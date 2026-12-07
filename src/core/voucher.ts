import { evaluate, evaluateAtAngle } from '../domain/analysis'
import { fields } from '../domain/records'
import { numberLabel } from './workspace'
import type {
  AngleCheck, Handoff, Item, Mark, MeasurementChange, Parameters, ReviewBasis, ReviewRecord,
  ReviewVerdict, Role, SampleMeasurement, Snapshot, Voucher, VoucherRecompute,
} from './types'

/** 演算快照实际参与的样件 id；旧快照没有 itemIds 时从 inputs 的「名称 · id」后缀解析 */
export function runItemIds(run: Snapshot): string[] {
  if (Array.isArray(run.itemIds) && run.itemIds.length) return [...run.itemIds]
  return run.inputs.map(text => text.slice(text.lastIndexOf(' · ') + 3)).filter(Boolean)
}

export function itemToSample(item: Item): SampleMeasurement {
  return { id: item.id, name: item.name, group: item.group, values: { ...item.values } }
}

export function formatMeasure(value: string | number, unit?: string): string {
  const text = typeof value === 'number' ? numberLabel(value) : String(value)
  return unit ? `${text}${unit}` : text
}

/** 用凭证冻结的测值与参数重新选档，返回与签发档位的比对结果 */
export function recomputeVoucher(voucher: Voucher): VoucherRecompute {
  const result = evaluate(voucher.samples, voucher.parameters)
  const selection = result.selection
  if (!selection) throw new Error('凭证中的测值或参数无效，无法复算。')
  return {
    angle: selection.angle,
    passed: selection.passed,
    glareWorst: selection.glareWorst,
    exposure: selection.exposure,
    matchesSignedAngle: selection.angle === voucher.selection.angle,
    headline: result.headline,
  }
}

export type BuildVoucherInput = {
  run: Snapshot
  items: Item[]
  note: string
  at: string
}

/** 签发时刻冻结各样件当时测值与所选档位，形成不可变凭证 */
export function buildVoucher({ run, items, note, at }: BuildVoucherInput): Voucher {
  const ids = runItemIds(run)
  const samples = ids
    .map(id => items.find(item => item.id === id))
    .filter((item): item is Item => Boolean(item))
    .map(itemToSample)
  if (!samples.length) throw new Error('演算引用的样件记录已不存在，无法签发凭证。')

  const result = evaluate(samples, run.parameters)
  const selection = result.selection ?? run.result.selection
  if (!selection) throw new Error('当前演算没有有效选档结果，无法签发凭证。')

  return {
    id: `VCH-${run.id}`,
    runId: run.id,
    scenario: run.scenario,
    issuedAt: at,
    note: note.trim(),
    parameters: { ...run.parameters },
    samples,
    selection,
    recompute: {
      angle: selection.angle,
      passed: selection.passed,
      glareWorst: selection.glareWorst,
      exposure: selection.exposure,
      matchesSignedAngle: selection.angle === (run.result.selection?.angle ?? selection.angle),
      headline: result.headline,
    },
  }
}

/** 比对凭证冻结测值与当前最新测值的逐字段差异，并确认旧值是否留在修订历史中 */
export function diffMeasurements(voucherSamples: SampleMeasurement[], currentItems: Item[]): MeasurementChange[] {
  const currentById = new Map(currentItems.map(item => [item.id, item]))
  const changes: MeasurementChange[] = []
  for (const before of voucherSamples) {
    const current = currentById.get(before.id)
    if (!current) continue
    for (const field of fields) {
      const beforeValue = before.values[field.key]
      const afterValue = current.values[field.key]
      if (String(beforeValue) === String(afterValue)) continue
      const retained = (current.revisions ?? []).some(revision =>
        String(revision.values[field.key] ?? '') === String(beforeValue ?? ''))
      changes.push({
        id: before.id,
        name: before.name,
        key: field.key,
        label: field.label,
        unit: field.unit,
        before: beforeValue,
        after: afterValue,
        oldValueRetained: retained,
      })
    }
  }
  return changes
}

function neighborBasis(marks: Mark[], signedAngle: number, glareLimit: number): ReviewBasis | null {
  const points = marks
    .map(mark => ({ angle: Number.parseFloat(mark.label), value: mark.value }))
    .filter(point => Number.isFinite(point.angle))
    .sort((a, b) => a.angle - b.angle)
  const index = points.findIndex(point => Math.abs(point.angle - signedAngle) < 1e-9)
  if (index < 0) return null
  const neighbors = [points[index - 1], points[index + 1]].filter((point): point is { angle: number; value: number } => Boolean(point))
  if (!neighbors.length) return null
  const detail = neighbors
    .map(point => `${point.angle}° 为 ${point.value.toFixed(2)}%`)
    .join('、')
  const allOverLimit = neighbors.every(point => point.value > glareLimit + 1e-8)
  return {
    id: 'neighbor-angles',
    title: '相邻扫描角对照',
    tone: allOverLimit ? 'good' : 'neutral',
    detail: `同一网格上相邻角度的最差残余反光分别为 ${detail}（反光门槛 ${glareLimit}%）。${allOverLimit ? `相邻角均超门槛，${signedAngle}° 是该方案下反光最弱的可行共同档。` : '可结合图表继续核对角度敏感性。'}`,
  }
}

export function buildReview(handoff: Handoff, items: Item[], at: string, reviewer: Role): ReviewRecord | string {
  const voucher = handoff.voucher
  if (!voucher) {
    return '这份交接单由升级前的记录签发，没有冻结签发时测值快照，无法按凭证复算；请用当前最新测值重新演算并签发新交接单。'
  }

  const currentById = new Map(items.map(item => [item.id, item]))
  const latestSamples: SampleMeasurement[] = []
  const missing: string[] = []
  for (const sample of voucher.samples) {
    const current = currentById.get(sample.id)
    if (current) latestSamples.push(itemToSample(current))
    else missing.push(`${sample.id} ${sample.name}`)
  }
  if (missing.length) return '凭证中的样件已被删除：' + missing.join('、') + '，无法对照最新测值复核。'

  const frozen = recomputeVoucher(voucher)

  const frame = evaluateAtAngle(latestSamples, voucher.parameters, voucher.selection.angle)
  if (!frame) return '最新测值无效，无法完成复核，请先在「反光测项」中修正。'
  const worstRow = frame.rows.reduce((a, b) => (b.ratio > a.ratio ? b : a))
  const latestAtSigned: AngleCheck = {
    angle: frame.angle,
    glareWorst: frame.glareWorst,
    exposure: frame.exposure,
    passed: frame.passed,
    worstId: worstRow.sample.item.id,
    worstName: worstRow.sample.item.name,
  }

  const latestResult = evaluate(latestSamples, voucher.parameters)
  const latestChoice = latestResult.selection
  if (!latestChoice) return '按最新测值重新选档失败，请检查方案参数。'

  const changes = diffMeasurements(voucher.samples, items)
  const basis: ReviewBasis[] = []

  basis.push({
    id: 'voucher-recompute',
    title: '凭证冻结测值可复算同一角度',
    tone: frozen.matchesSignedAngle ? 'good' : 'warn',
    detail: `按凭证冻结的 ${voucher.samples.length} 件样件签发时测值与「${voucher.scenario}」参数复算，采用角为 ${frozen.angle}°，与交接单载明的 ${voucher.selection.angle}° ${frozen.matchesSignedAngle ? '一致' : '不一致'}；复算最大残余反光 ${frozen.glareWorst.toFixed(2)}%、最大曝光补偿 ${frozen.exposure.toFixed(2)} EV。`,
  })

  if (changes.length) {
    for (const change of changes) {
      basis.push({
        id: `change-${change.id}-${change.key}`,
        title: `测值更正：${change.name}·${change.label}`,
        tone: 'warn',
        detail: `旧值 ${formatMeasure(change.before, change.unit)} 已更正为 ${formatMeasure(change.after, change.unit)}。${change.oldValueRetained ? '旧值完整保留在该样件的测值修订历史中，可随时追溯。' : '未在测值修订历史中找到该旧值留存，请注意补录更正依据。'}`,
      })
    }
  } else {
    basis.push({
      id: 'no-change',
      title: '凭证测值与当前测项一致',
      tone: 'neutral',
      detail: '签发后各样件测值未发生更正，可直接按凭证档位执行当天拍样。',
    })
  }

  basis.push({
    id: 'original-gear',
    title: `交接单原档位 ${voucher.selection.angle}° 的双门槛复核`,
    tone: latestAtSigned.passed ? 'good' : 'warn',
    detail: `以最新测值在原档位复算：最大残余反光 ${latestAtSigned.glareWorst.toFixed(2)}%（最差样件：${latestAtSigned.worstName}），门槛至多 ${voucher.selection.glareLimit}%；最大曝光补偿 ${latestAtSigned.exposure.toFixed(2)} EV，预算 ${voucher.selection.evLimit} EV。两个门槛${latestAtSigned.passed ? '都满足' : '存在超限，原档位不再可用'}。`,
  })

  basis.push({
    id: 'latest-choice',
    title: '按最新测值重新选档',
    tone: latestChoice.angle === voucher.selection.angle && latestChoice.passed ? 'good' : 'warn',
    detail: `以同一方案参数重新扫描，最优共同档为 ${latestChoice.angle}°（${latestChoice.passed ? '双门槛通过' : '无全部通过档，取反光最弱备选'}）；最大残余反光 ${latestChoice.glareWorst.toFixed(2)}%，最大曝光补偿 ${latestChoice.exposure.toFixed(2)} EV。新拍批次应以这次最新测值选档结果为准。`,
  })

  const neighbor = neighborBasis(latestResult.plot.marks, voucher.selection.angle, voucher.selection.glareLimit)
  if (neighbor) basis.push(neighbor)

  const voucherMatches = frozen.matchesSignedAngle
  let verdict: ReviewVerdict
  let conclusion: string
  const changeSummary = changes.length
    ? `期间${changes.map(change => `${change.name}的「${change.label}」由 ${formatMeasure(change.before, change.unit)} 更正为 ${formatMeasure(change.after, change.unit)}`).join('；')}。`
    : ''

  if (latestAtSigned.passed && latestChoice.angle === voucher.selection.angle && voucherMatches) {
    verdict = 'usable'
    conclusion = `复核结论：旧交接单（${voucher.selection.angle}° 共同偏振档）仍可用于当天拍样。${changeSummary}更正后在原档位复算的最大残余反光为 ${latestAtSigned.glareWorst.toFixed(2)}%（≤ ${voucher.selection.glareLimit}% 门槛，最差为${latestAtSigned.worstName}），最大曝光补偿 ${latestAtSigned.exposure.toFixed(2)} EV（≤ ${voucher.selection.evLimit} EV 预算）；按最新测值重新选档的最优角仍是 ${voucher.selection.angle}°，且导出凭证中的冻结测值可复算出同一角度。`
  } else if (latestAtSigned.passed) {
    verdict = 'renew'
    conclusion = `复核结论：旧交接单的 ${voucher.selection.angle}° 档在最新测值下仍满足双门槛，可作为当天拍样的兜底档位；但按最新测值重新选档的最优共同档已变为 ${latestChoice.angle}°，新拍批次应在工作台按最新测值重新演算并签发新交接单。`
  } else {
    verdict = 'invalid'
    conclusion = `复核结论：旧交接单的 ${voucher.selection.angle}° 档在测值更正后已不能同时满足双门槛（最大残余反光 ${latestAtSigned.glareWorst.toFixed(2)}% / 上限 ${voucher.selection.glareLimit}%；最大曝光补偿 ${latestAtSigned.exposure.toFixed(2)} EV / 预算 ${voucher.selection.evLimit} EV），不能继续用于当天拍样；须按最新测值重新选档并签发新交接单。`
  }

  return {
    id: crypto.randomUUID(),
    at,
    reviewer,
    verdict,
    conclusion,
    basis,
    signedAngle: voucher.selection.angle,
    frozen,
    latestAtSigned,
    latestChoice,
    changes,
  }
}

export const verdictMeta: Record<ReviewVerdict, { label: string; tone: 'good' | 'warn' | 'neutral' }> = {
  usable: { label: '可继续当天拍样', tone: 'good' },
  renew: { label: '原档可用·建议重新选档', tone: 'warn' },
  invalid: { label: '不可使用·须重新签发', tone: 'warn' },
}
