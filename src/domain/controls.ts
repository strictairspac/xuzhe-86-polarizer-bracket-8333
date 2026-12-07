import type { Field, Scenario } from '../core/types'

export const controls: Field[] = [
  {"key": "start", "label": "扫描起始角", "type": "number", "unit": "°", "min": 0, "max": 180, "step": 1},
  {"key": "end", "label": "扫描终点角", "type": "number", "unit": "°", "min": 0, "max": 180, "step": 1},
  {"key": "step", "label": "扫描角步长", "type": "number", "unit": "°", "min": 1, "max": 90, "step": 1},
  {"key": "glareLimit", "label": "曝光后反光占灰卡上限", "type": "number", "unit": "%", "min": 0.1, "max": 300, "step": 0.1},
  {"key": "evLimit", "label": "曝光补偿预算", "type": "number", "unit": "EV", "min": 0, "max": 10, "step": 0.1},
]

export const scenarios: Scenario[] = [
  {"name": "全转角选档", "description": "允许一圈无向角扫描，最大反光占比 15%，补偿预算 1.4 EV。", "values": {"start": 0, "end": 180, "step": 15, "glareLimit": 15, "evLimit": 1.4}},
  {"name": "夹具限角", "description": "夹具限位在 45–65°，试算所剩三个角度。", "values": {"start": 45, "end": 65, "step": 10, "glareLimit": 15, "evLimit": 1.4}},
  {"name": "曝光从严复核", "description": "开放扫描，将补偿预算收紧至 1 EV。", "values": {"start": 0, "end": 180, "step": 15, "glareLimit": 25, "evLimit": 1}},
]
