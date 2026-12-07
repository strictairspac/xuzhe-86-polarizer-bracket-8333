<script setup lang="ts">
import { computed } from 'vue'
import { fields } from '../domain/records'
import { rowTime } from '../core/workspace'
import type { Item, MeasurementRevision } from '../core/types'
import { formatMeasure } from '../core/voucher'

const props = defineProps<{ item: Item }>()
defineEmits<{ close: [] }>()

const revisions = computed<MeasurementRevision[]>(() => [...(props.item.revisions ?? [])].reverse())

function fieldOf(key: string) {
  return fields.find(field => field.key === key)
}
function isChanged(revision: MeasurementRevision, key: string) {
  return String(revision.values[key] ?? '') !== String(props.item.values[key] ?? '')
}
function changedFields(revision: MeasurementRevision) {
  return fields.filter(field => isChanged(revision, field.key))
}
</script>

<template>
  <div class="edit-layer" @keydown.esc="$emit('close')">
    <section ref="dialog" class="edit-sheet revision-sheet" role="dialog" aria-modal="true" aria-labelledby="revision-heading">
      <div class="editor-title">
        <h2 id="revision-heading">测值修订历史 · {{ item.name }}</h2>
        <AppButton @click="$emit('close')">关闭</AppButton>
      </div>
      <p class="revision-intro">每次保存测值更正前，系统都会把更正前的完整测值自动留存为一条修订；旧值不随覆盖丢失。</p>
      <div v-if="!revisions.length" class="empty">该记录自录入以来尚未更正过测值。</div>
      <ol v-else class="revision-list">
        <li v-for="revision in revisions" :key="revision.id" class="revision-card" data-testid="revision-card">
          <div class="revision-head">
            <strong>{{ rowTime(revision.at) }}</strong>
            <small>{{ revision.reason ?? '测值更正留存' }}</small>
          </div>
          <table v-if="changedFields(revision).length" class="revision-diff">
            <thead><tr><th scope="col">测项</th><th scope="col">更正前旧值</th><th scope="col">当前值</th></tr></thead>
            <tbody>
              <tr v-for="field in changedFields(revision)" :key="field.key" data-testid="revision-change">
                <th scope="row">{{ field.label }}<small v-if="field.unit">（{{ field.unit }}）</small></th>
                <td class="old-value">{{ formatMeasure(revision.values[field.key], field.unit) }}</td>
                <td class="new-value">{{ formatMeasure(item.values[field.key], field.unit) }}</td>
              </tr>
            </tbody>
          </table>
          <details class="revision-snapshot">
            <summary>查看该次更正前的全部测值</summary>
            <dl class="revision-values">
              <div v-for="field in fields" :key="field.key">
                <dt>{{ field.label }}</dt>
                <dd>{{ formatMeasure(revision.values[field.key], field.unit) }}</dd>
              </div>
            </dl>
          </details>
        </li>
      </ol>
    </section>
  </div>
</template>
