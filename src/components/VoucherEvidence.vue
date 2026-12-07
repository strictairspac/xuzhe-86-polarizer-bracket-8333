<script setup lang="ts">
import { computed } from 'vue'
import { fields } from '../domain/records'
import { rowTime } from '../core/workspace'
import { recomputeVoucher } from '../core/voucher'
import type { Voucher } from '../core/types'

const props = defineProps<{ voucher: Voucher }>()

const check = computed(() => recomputeVoucher(props.voucher))
const parameters = computed(() => [
  `扫描 ${props.voucher.parameters.start}–${props.voucher.parameters.end}°`,
  `步长 ${props.voucher.parameters.step}°`,
  `反光门槛 ${props.voucher.parameters.glareLimit}%`,
  `曝光预算 ${props.voucher.parameters.evLimit} EV`,
])
</script>

<template>
  <section class="panel voucher-panel" data-testid="voucher-panel">
    <div class="actions voucher-head">
      <h2>签发凭证 · 当时测值与档位</h2>
      <StatusPill tone="good">测值已冻结</StatusPill>
    </div>
    <dl class="voucher-meta">
      <div><dt>凭证号</dt><dd class="mono" data-testid="voucher-id">{{ voucher.id }}</dd></div>
      <div><dt>签发时间</dt><dd>{{ rowTime(voucher.issuedAt) }}</dd></div>
      <div><dt>演算方案</dt><dd>{{ voucher.scenario }}</dd></div>
      <div><dt>选档参数</dt><dd>{{ parameters.join(' · ') }}</dd></div>
    </dl>

    <div class="voucher-gear" data-testid="voucher-selection">
      <div class="gear-angle"><span>所选共同档位</span><strong>{{ voucher.selection.angle }}°</strong></div>
      <div class="gear-metric"><span>最大残余反光</span><strong>{{ voucher.selection.glareWorst.toFixed(2) }}%</strong><small>门槛 {{ voucher.selection.glareLimit }}%</small></div>
      <div class="gear-metric"><span>最大曝光补偿</span><strong>{{ voucher.selection.exposure.toFixed(2) }} EV</strong><small>预算 {{ voucher.selection.evLimit }} EV</small></div>
      <StatusPill :tone="voucher.selection.passed ? 'good' : 'warn'">{{ voucher.selection.passed ? '两个门槛都满足' : '门槛未全过' }}</StatusPill>
    </div>

    <h3 class="voucher-table-title">签发时各样件测值（{{ voucher.samples.length }} 件，导出 JSON 含同份数据）</h3>
    <div class="table-scroll">
      <table class="voucher-table" aria-label="签发时冻结的样件测值">
        <thead><tr>
          <th scope="col">样件</th><th scope="col">分组</th>
          <th v-for="field in fields" :key="field.key" scope="col">{{ field.label }}<small v-if="field.unit">（{{ field.unit }}）</small></th>
        </tr></thead>
        <tbody>
          <tr v-for="sample in voucher.samples" :key="sample.id" data-testid="voucher-sample-row" :data-sample-id="sample.id">
            <th scope="row">{{ sample.name }}<small class="mono"> {{ sample.id }}</small></th>
            <td>{{ sample.group }}</td>
            <td v-for="field in fields" :key="field.key" class="mono">{{ sample.values[field.key] }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="recompute-check" :class="check.matchesSignedAngle ? 'is-good' : 'is-warn'" data-testid="voucher-recompute">
      <StatusPill :tone="check.matchesSignedAngle ? 'good' : 'warn'">
        {{ check.matchesSignedAngle ? '复算一致' : '复算不一致' }}
      </StatusPill>
      <p>
        按凭证内冻结测值与参数复算：<strong>采用角 {{ check.angle }}°</strong>，最大残余反光 {{ check.glareWorst.toFixed(2) }}%，最大曝光补偿 {{ check.exposure.toFixed(2) }} EV；
        与签发档位 <strong>{{ voucher.selection.angle }}°</strong>{{ check.matchesSignedAngle ? '相同，导出凭证可据此复算出同一角度。' : '不同，请复核签发过程。' }}
      </p>
    </div>
    <p class="voucher-note">交接说明：{{ voucher.note }}</p>
  </section>
</template>

<style scoped>
.voucher-head h2 { margin-bottom: 0; }
.voucher-meta { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px 18px; margin: 14px 0; }
.voucher-meta dt { font-size: 12px; color: var(--muted); }
.voucher-meta dd { margin: 2px 0 0; font-size: 14px; overflow-wrap: anywhere; }
.mono { font-family: var(--code); font-size: .92em; }
.voucher-gear { display: flex; align-items: center; gap: 18px; flex-wrap: wrap; padding: 16px; background: var(--panel-strong); border: 1px solid var(--line); margin-bottom: 16px; }
.gear-angle { display: grid; }
.gear-angle span, .gear-metric span { font-size: 12px; color: var(--muted); }
.gear-angle strong { font: 600 clamp(30px, 3vw, 42px) var(--code); color: var(--accent); line-height: 1.1; }
.gear-metric { display: grid; gap: 1px; }
.gear-metric strong { font: 600 20px var(--code); }
.gear-metric small { color: var(--muted); font-size: 12px; }
.voucher-table-title { margin: 6px 0 8px; font-size: 15px; }
.voucher-table { font-size: 13px; }
.recompute-check { display: flex; align-items: flex-start; gap: 12px; margin-top: 14px; padding: 13px 15px; border: 1px solid var(--line); }
.recompute-check.is-good { background: color-mix(in oklch, var(--good) 9%, var(--panel)); border-color: color-mix(in oklch, var(--good) 45%, var(--line)); }
.recompute-check.is-warn { background: color-mix(in oklch, var(--warn) 10%, var(--panel)); border-color: color-mix(in oklch, var(--warn) 45%, var(--line)); }
.recompute-check p { margin: 0; font-size: 14px; color: var(--fg); }
.voucher-note { margin: 12px 0 0; font-size: 13px; white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
