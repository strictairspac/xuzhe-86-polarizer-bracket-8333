import { fields, seedRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { readState, writeState } from './storage'
import { evaluate } from '../domain/analysis'
import { validateFields } from './validation'
import { buildReview, buildVoucher } from './voucher'
import type { Handoff, Item, Parameters, Role, Snapshot, State } from './types'

function freshState(): State {
  return {
    items: structuredClone(seedRecords).map(item => ({ ...item, revisions: [] })),
    runs: [],
    handoffs: [],
    role: 'operator',
  }
}

export function createWorkspace() {
  let current: State = readState() ?? freshState()
  const observers = new Set<() => void>()

  function commit(next: State) {
    const error = writeState(next)
    if (!error) {
      current = next
      for (const refresh of observers) refresh()
    }
    return error
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) { return commit({ ...current, role }) },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item: Item = {
        ...source,
        name: source.name.trim(),
        group: source.group.trim(),
        values: { ...source.values },
        revisions: Array.isArray(source.revisions) ? source.revisions : [],
      }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      if (!item.id) return commit({ ...current, items: [...current.items, { ...item, id: crypto.randomUUID() }] })

      const existing = current.items.find(record => record.id === item.id)
      if (!existing) return '这份记录已经不存在，请刷新后重试。'

      // 任一测值被更正：先把更正前的完整测值快照存入修订历史，旧值不再被覆盖丢失
      const measuredChanged = fields.some(field =>
        String(existing.values[field.key] ?? '') !== String(item.values[field.key] ?? ''))
      const revisions = [...(existing.revisions ?? [])]
      if (measuredChanged) {
        revisions.push({
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          reason: '测值更正前自动留存',
          values: { ...existing.values },
        })
      }
      const updated: Item = { ...item, revisions }
      return commit({ ...current, items: current.items.map(record => record.id === item.id ? updated : record) })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      return commit({ ...current, items: current.items.filter(item => item.id !== id) })
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const run: Snapshot = {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          scenario,
          parameters: { ...parameters },
          inputs: items.map(item => item.name + ' · ' + item.id),
          itemIds: items.map(item => item.id),
          result: evaluate(items, parameters),
        }
        return commit({ ...current, runs: [run, ...current.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    /**
     * 签发交接单：在签发时刻冻结各样件当时测值与所选档位，生成可复算凭证。
     * 同一演算（runId）只允许一份交接凭证；重试签发直接返回成功，不新增重复凭证。
     */
    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      const run = current.runs.find(record => record.id === runId)
      if (!run) return '这份演算记录已经不存在。'
      if (current.handoffs.some(handoff => handoff.runId === runId)) return ''

      const at = new Date().toISOString()
      let voucher
      try {
        voucher = buildVoucher({ run, items: current.items, note: note.trim(), at })
      } catch (error) {
        return error instanceof Error ? error.message : '凭证生成失败，请检查样件测值。'
      }
      const handoff: Handoff = {
        id: crypto.randomUUID(),
        runId,
        at,
        note: note.trim(),
        voucher,
      }
      return commit({ ...current, handoffs: [handoff, ...current.handoffs] })
    },
    /** 复核已签发的旧交接单：对照最新测值复算，结论与依据写回同一张交接单；重复复核只更新结论 */
    review(runId: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后执行复核。'
      const handoff = current.handoffs.find(record => record.runId === runId)
      if (!handoff) return '这份交接单尚未签发，无法复核。'
      const review = buildReview(handoff, current.items, new Date().toISOString(), current.role)
      if (typeof review === 'string') return review
      const handoffs = current.handoffs.map(record => record.runId === runId ? { ...record, review } : record)
      return commit({ ...current, handoffs })
    },
  }
}

export const workspace = createWorkspace()
