import { meta } from './workspace'
import type { State } from './types'

const key = meta.slug + ':workspace:v1'

function normalizeState(data: unknown): State | undefined {
  if (!data || typeof data !== 'object') return undefined
  const raw = data as Record<string, unknown>
  if (!Array.isArray(raw.items) || !Array.isArray(raw.runs) || !Array.isArray(raw.handoffs)) return undefined
  if (!['operator', 'reviewer', 'reader'].includes(String(raw.role))) return undefined
  // 旧版本记录没有测值修订历史，统一补空数组，避免历史面板读取异常
  const items = (raw.items as Array<Record<string, unknown>>).map(item => ({
    ...item,
    revisions: Array.isArray(item.revisions) ? item.revisions : [],
  }))
  return { ...(raw as unknown as State), items: items as State['items'] }
}

export function readState(): State | undefined {
  try {
    return normalizeState(JSON.parse(localStorage.getItem(key) ?? 'null'))
  } catch {
    return undefined
  }
}

export function writeState(state: State) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}
