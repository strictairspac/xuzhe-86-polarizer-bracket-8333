export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type MeasurementRevision = {
  id: string
  at: string
  /** 更正前的完整测值快照，旧值一经留存不会被后续覆盖 */
  values: Record<string, InputValue>
  reason?: string
}
export type Item = { id: string; name: string; group: string; values: Record<string, InputValue>; note: string; revisions?: MeasurementRevision[] }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type PlotBlock = { x: number; y: number; width: number; height: number; label?: string; tone?: Tone }
export type PlotPath = { points: [number, number][]; tone?: Tone; color?: string; filled?: boolean }
export type PlotLayout = { width: number; height: number; blocks?: PlotBlock[]; paths?: PlotPath[] }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack'; layout?: PlotLayout }
export type SelectionRow = { id: string; name: string; ratio: number; ev: number; glarePass: boolean; evPass: boolean }
export type SelectionSummary = {
  angle: number
  passed: boolean
  glareWorst: number
  exposure: number
  glareLimit: number
  evLimit: number
  worstId: string
  worstName: string
  rows: SelectionRow[]
}
export type Result = { headline: string; summary: string; metrics: Metric[]; findings: Finding[]; plot: Plot; selection?: SelectionSummary }
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'
export type Snapshot = { id: string; at: string; scenario: string; parameters: Parameters; inputs: string[]; itemIds?: string[]; result: Result }

/** 签发时冻结的各样件测值（与实时测项分开保存的凭证副本） */
export type SampleMeasurement = { id: string; name: string; group: string; values: Record<string, InputValue> }
export type VoucherRecompute = {
  angle: number
  passed: boolean
  glareWorst: number
  exposure: number
  /** 用凭证测值与参数复算出的角度是否等于签发档位 */
  matchesSignedAngle: boolean
  headline: string
}
export type Voucher = {
  /** 确定性凭证号，同一演算只可能有一张凭证 */
  id: string
  runId: string
  scenario: string
  issuedAt: string
  note: string
  parameters: Parameters
  samples: SampleMeasurement[]
  /** 签发时选定的共同档位与逐项指标 */
  selection: SelectionSummary
  recompute: VoucherRecompute
}

export type ReviewVerdict = 'usable' | 'renew' | 'invalid'
export type ReviewBasis = { id: string; title: string; detail: string; tone: Tone }
export type MeasurementChange = {
  id: string
  name: string
  key: string
  label: string
  unit?: string
  before: InputValue
  after: InputValue
  /** 旧值是否已在该样件的测值修订历史中留存 */
  oldValueRetained: boolean
}
export type AngleCheck = { angle: number; glareWorst: number; exposure: number; passed: boolean; worstId: string; worstName: string }
export type ReviewRecord = {
  id: string
  at: string
  reviewer: Role
  verdict: ReviewVerdict
  conclusion: string
  basis: ReviewBasis[]
  signedAngle: number
  /** 用凭证冻结旧测值复算的结果 */
  frozen: VoucherRecompute
  /** 用最新测值在交接单原档位复算的结果 */
  latestAtSigned: AngleCheck
  /** 用最新测值按同一参数重新选档的结果 */
  latestChoice: SelectionSummary
  changes: MeasurementChange[]
}
export type Handoff = { runId: string; id?: string; at: string; note: string; voucher?: Voucher; review?: ReviewRecord }
export type State = { items: Item[]; runs: Snapshot[]; handoffs: Handoff[]; role: Role }
