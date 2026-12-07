<script setup lang="ts">
import { computed, ref } from 'vue'
import { exportHandoff } from '../core/exports'
import { meta, rowTime } from '../core/workspace'
import { verdictMeta } from '../core/voucher'
import { useWorkspace, workspace } from '../store'
import ResultPanel from '../components/ResultPanel.vue'
import SectionHead from '../components/SectionHead.vue'
import VoucherEvidence from '../components/VoucherEvidence.vue'
import ReviewConclusion from '../components/ReviewConclusion.vue'
import type { Handoff } from '../core/types'

const app = useWorkspace()
const selected = ref('')
const note = ref('')
const error = ref('')
const busy = ref(false)

const run = computed(() => app.state.runs.find(row => row.id === selected.value) ?? app.state.runs[0])
const handoff = computed(() => app.state.handoffs.find(item => item.runId === run.value?.id))
const signed = computed(() => Boolean(handoff.value))
const isReviewer = computed(() => app.state.role === 'reviewer')

function choose(id: string) {
  selected.value = id
  note.value = ''
  error.value = ''
}
function handoffRun(runId: string) {
  return app.state.runs.find(row => row.id === runId)
}
function handoffAngle(item: Handoff) {
  if (item.voucher) return item.voucher.selection.angle
  return handoffRun(item.runId)?.result.selection?.angle ?? '—'
}
function handoffSampleCount(item: Handoff) {
  return item.voucher?.samples.length ?? handoffRun(item.runId)?.inputs.length ?? 0
}
async function sign() {
  if (!run.value || busy.value) return
  busy.value = true
  error.value = workspace.sign(run.value.id, note.value)
  busy.value = false
  if (!error.value) note.value = ''
}
function review() {
  if (!run.value) return
  error.value = workspace.review(run.value.id)
}
function exportVoucher() {
  if (run.value && handoff.value) exportHandoff(run.value, handoff.value, app.state.items)
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[3]" hint="每次签发都冻结各样件当时测值与所选档位，导出凭证可复算同一角度；复核员对照最新测值给出旧单能否当天拍样的结论与依据。" />
    <div v-if="run" class="work-grid handoff-grid">
      <div class="result-stack">
        <section class="panel" data-testid="handoff-list-panel">
          <div class="actions panel-heading-row">
            <h2>交接单</h2>
            <StatusPill :tone="app.state.handoffs.length ? 'good' : 'neutral'">{{ app.state.handoffs.length }} 份</StatusPill>
          </div>
          <p v-if="!app.state.handoffs.length" class="muted list-hint">尚未签发交接单。先在下方「演算历史」选择一次演算，填写说明后由复核员签发。</p>
          <div v-else class="run-list">
            <button v-for="item in app.state.handoffs" :key="item.runId" type="button"
              class="run-choice handoff-choice" :aria-pressed="run.id === item.runId"
              data-testid="handoff-item" @click="choose(item.runId)">
              <strong>{{ item.voucher?.scenario ?? handoffRun(item.runId)?.scenario ?? '拍样交接单' }}</strong>
              <small>{{ rowTime(item.at) }} · {{ handoffSampleCount(item) }} 件样件 · 档位 {{ handoffAngle(item) }}°</small>
              <span class="badge-row">
                <StatusPill tone="good">已签发</StatusPill>
                <StatusPill v-if="item.review" :tone="verdictMeta[item.review.verdict].tone" data-testid="handoff-review-badge">
                  {{ verdictMeta[item.review.verdict].label }}
                </StatusPill>
              </span>
            </button>
          </div>
        </section>

        <section class="panel">
          <h2>演算历史</h2>
          <div class="run-list">
            <button v-for="row in app.state.runs" :key="row.id" type="button" class="run-choice" :aria-pressed="run.id === row.id"
              data-testid="run-choice" @click="choose(row.id)">
              <strong>{{ row.scenario }}</strong>
              <small>{{ rowTime(row.at) }} · {{ row.inputs.length }} 条输入 · 采用 {{ row.result.selection?.angle ?? '—' }}°</small>
              <StatusPill v-if="app.state.handoffs.some(item => item.runId === row.id)" tone="good">已签发</StatusPill>
            </button>
          </div>
        </section>

        <section class="panel" data-testid="sign-panel">
          <div class="actions panel-heading-row">
            <h2>交接凭证签发</h2>
            <StatusPill :tone="signed ? 'good' : 'neutral'" data-testid="sign-status">{{ signed ? '已签发' : '待签发' }}</StatusPill>
          </div>
          <p v-if="handoff" class="signed-note">
            {{ handoff.note }}<br />
            <small>{{ rowTime(handoff.at) }}<template v-if="handoff.voucher"> · 凭证号 {{ handoff.voucher.id }}</template></small>
          </p>
          <label v-else class="field"><span>交接说明</span>
            <textarea v-model="note" rows="3" :disabled="!isReviewer"
              placeholder="例如：六件样件按 90° 共同档翻拍，最大残余反光与曝光补偿均在门槛内。" />
          </label>
          <div class="actions action-row">
            <AppButton v-if="!signed" primary data-testid="sign-handoff"
              :disabled="!isReviewer || busy" @click="sign">
              {{ busy ? '签发中…' : '签发交接单 · 保存拍样交接' }}
            </AppButton>
            <AppButton v-if="signed" data-testid="export-voucher" :disabled="app.state.role === 'reader'" @click="exportVoucher">
              导出凭证
            </AppButton>
          </div>
          <p v-if="!signed" class="sign-hint">签发时会把本次演算所选样件的<b>当时测值</b>、方案参数与所选档位冻结进凭证；同一演算重复签发不会生成第二张凭证。</p>
          <p v-if="!signed && !isReviewer" class="role-hint">请切换到复核员签发；录入员可运行演算，访客仅可查看。</p>
          <p v-if="signed && handoff && !handoff.voucher" class="feedback" role="alert">
            该交接单由升级前的记录签发，未冻结测值快照，导出凭证无法复算当时档位；请用最新测值重新演算并签发新交接单。
          </p>
          <p v-if="error" class="feedback" role="alert" data-testid="handoff-error">{{ error }}</p>
        </section>
      </div>

      <div class="result-stack">
        <ResultPanel :result="run.result" />
        <VoucherEvidence v-if="handoff?.voucher" :voucher="handoff.voucher" />
        <ReviewConclusion v-if="handoff?.review" :review="handoff.review" :can-review="isReviewer" @rerun="review" />
        <section v-else-if="signed && isReviewer && handoff?.voucher" class="panel review-prompt" data-testid="review-prompt">
          <h2>复核这张旧交接单</h2>
          <p>系统将用凭证冻结的签发测值与各样件<b>最新测值</b>分别复算：核对凭证能否重现同一角度、交接单原档位在更正后是否仍满足双门槛，并给出复核结论与依据。</p>
          <div class="actions">
            <AppButton primary data-testid="review-handoff" @click="review">执行复核（给出结论和依据）</AppButton>
          </div>
        </section>
        <section v-else-if="signed && !isReviewer && handoff?.voucher" class="panel review-prompt">
          <h2>旧单复核</h2>
          <p>该交接单已冻结测值与档位。切换到「复核员」身份后，可对照最新测值出具能否继续当天拍样的结论和依据。</p>
        </section>
      </div>
    </div>
    <section v-else class="empty">暂无结果。<RouterLink class="app-link" to="/workbench">前往{{ meta.modules[2] }}</RouterLink></section>
  </main>
</template>

<style scoped>
.panel-heading-row { justify-content: space-between; }
.panel-heading-row h2 { margin-bottom: 0; }
.list-hint { font-size: 13px; margin: 0; }
.handoff-choice { position: relative; }
.badge-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
.sign-hint { font-size: 13px; margin: 12px 0 0; }
.role-hint { font-size: 13px; color: var(--warn); margin: 10px 0 0; }
.review-prompt p { font-size: 14px; }
</style>
