import { evaluate } from '../domain/analysis'
import { meta } from './workspace'
import { recomputeVoucher } from './voucher'
import type { Handoff, Item, Snapshot } from './types'

export type ExportPayload = {
  format: string
  workspace: string
  exportedAt: string
  method: string
  run: Snapshot
  handoff: Handoff | null
  voucher: Handoff['voucher'] | null
  recompute: ReturnType<typeof buildRecompute> | null
  measurementRevisions: Array<{ id: string; name: string; revisions: Item['revisions'] }>
}

function buildRecompute(handoff: Handoff | null | undefined) {
  const voucher = handoff?.voucher
  if (!voucher) return null
  return {
    /** 用凭证内冻结的样件测值与方案参数独立复算 */
    samples: voucher.samples,
    parameters: voucher.parameters,
    summary: recomputeVoucher(voucher),
    result: evaluate(voucher.samples, voucher.parameters),
  }
}

export function buildExportPayload(run: Snapshot, handoff?: Handoff | null, items: Item[] = []): ExportPayload {
  const voucher = handoff?.voucher ?? null
  const voucherIds = new Set(voucher?.samples.map(sample => sample.id) ?? [])
  return {
    format: 'polarizer-handoff-v2',
    workspace: meta.title,
    exportedAt: new Date().toISOString(),
    method: '相对偏振轴差的 cos² 模型加漏光底：reflection = glare × (leak + (1-leak)·cos²(angle-axis))；'
      + '残余反光占比 = 100·reflection /(diffuse·pass)，曝光补偿 EV = -log2(pass)。'
      + '先按最大残余反光与曝光补偿双门槛筛档，再从通过档中选反光最弱角度。',
    run,
    handoff: handoff ?? null,
    voucher,
    recompute: buildRecompute(handoff),
    measurementRevisions: items
      .filter(item => voucherIds.has(item.id))
      .map(item => ({ id: item.id, name: item.name, revisions: item.revisions ?? [] })),
  }
}

export function exportHandoff(run: Snapshot, handoff?: Handoff | null, items: Item[] = []) {
  const payload = buildExportPayload(run, handoff, items)
  const text = JSON.stringify(payload, null, 2)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }))
  const suffix = handoff?.voucher?.id?.replace('VCH-', '').slice(0, 8) || run.id.slice(0, 8)
  const anchor = Object.assign(document.createElement('a'), {
    href: url,
    download: meta.slug + '-' + suffix + '.json',
  })
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
