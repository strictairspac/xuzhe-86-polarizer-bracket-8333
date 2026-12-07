<script setup lang="ts">
import { rowTime } from '../core/workspace'
import { verdictMeta } from '../core/voucher'
import type { ReviewRecord } from '../core/types'

defineProps<{ review: ReviewRecord; canReview: boolean }>()
const emit = defineEmits<{ rerun: [] }>()
</script>

<template>
  <section class="panel review-panel" data-testid="review-conclusion-panel">
    <div class="actions review-head">
      <h2>复核结论与依据</h2>
      <StatusPill :tone="verdictMeta[review.verdict].tone" data-testid="review-verdict-pill">{{ verdictMeta[review.verdict].label }}</StatusPill>
    </div>
    <p class="review-conclusion" data-testid="review-conclusion">{{ review.conclusion }}</p>
    <p class="review-meta">复核时间 {{ rowTime(review.at) }} · 复核身份 {{ review.reviewer === 'reviewer' ? '复核员' : review.reviewer }}</p>

    <div class="table-scroll">
      <table class="review-compare" data-testid="review-compare" aria-label="三种口径复算对照">
        <thead><tr><th scope="col">复算口径</th><th scope="col">角度</th><th scope="col">最大残余反光</th><th scope="col">最大曝光补偿</th><th scope="col">双门槛</th></tr></thead>
        <tbody>
          <tr>
            <th scope="row">凭证冻结旧测值复算</th>
            <td class="mono">{{ review.frozen.angle }}°</td>
            <td class="mono">{{ review.frozen.glareWorst.toFixed(2) }}%</td>
            <td class="mono">{{ review.frozen.exposure.toFixed(2) }} EV</td>
            <td><StatusPill :tone="review.frozen.passed ? 'good' : 'warn'">{{ review.frozen.passed ? '满足' : '超限' }}</StatusPill></td>
          </tr>
          <tr>
            <th scope="row">最新测值 · 交接单原档位 {{ review.signedAngle }}°</th>
            <td class="mono">{{ review.latestAtSigned.angle }}°</td>
            <td class="mono">{{ review.latestAtSigned.glareWorst.toFixed(2) }}%<small>（{{ review.latestAtSigned.worstName }}）</small></td>
            <td class="mono">{{ review.latestAtSigned.exposure.toFixed(2) }} EV</td>
            <td><StatusPill :tone="review.latestAtSigned.passed ? 'good' : 'warn'">{{ review.latestAtSigned.passed ? '满足' : '超限' }}</StatusPill></td>
          </tr>
          <tr>
            <th scope="row">最新测值 · 按同参数重新选档</th>
            <td class="mono"><strong>{{ review.latestChoice.angle }}°</strong></td>
            <td class="mono">{{ review.latestChoice.glareWorst.toFixed(2) }}%</td>
            <td class="mono">{{ review.latestChoice.exposure.toFixed(2) }} EV</td>
            <td><StatusPill :tone="review.latestChoice.passed ? 'good' : 'warn'">{{ review.latestChoice.passed ? '满足' : '超限' }}</StatusPill></td>
          </tr>
        </tbody>
      </table>
    </div>

    <ul class="findings review-basis">
      <li v-for="basis in review.basis" :key="basis.id" :data-basis-id="basis.id">
        <div><h3>{{ basis.title }}</h3><p>{{ basis.detail }}</p></div>
        <StatusPill :tone="basis.tone">{{ basis.tone === 'good' ? '通过' : basis.tone === 'warn' ? '关注' : '记录' }}</StatusPill>
      </li>
    </ul>

    <div v-if="canReview" class="actions action-row">
      <AppButton data-testid="rerun-review" @click="emit('rerun')">重新执行复核（重试不新增凭证）</AppButton>
    </div>
  </section>
</template>

<style scoped>
.review-head h2 { margin-bottom: 0; }
.review-conclusion { font-size: 15px; color: var(--fg); background: var(--panel-strong); border-left: 4px solid var(--accent); padding: 13px 16px; margin: 12px 0 6px; white-space: pre-wrap; overflow-wrap: anywhere; }
.review-meta { font-size: 12px; margin-bottom: 12px; }
.review-compare { width: 100%; border-collapse: collapse; font-size: 13px; }
.review-compare th, .review-compare td { padding: 10px 12px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; }
.review-compare thead th { background: var(--panel-strong); }
.review-compare small { color: var(--muted); }
.review-basis { margin-top: 8px; }
</style>
