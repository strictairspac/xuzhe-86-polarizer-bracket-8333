<script setup lang="ts">
import type { Field, Item } from '../core/types'
defineProps<{ items: Item[]; fields: Field[]; editable: boolean }>()
defineEmits<{ edit: [item: Item]; history: [item: Item] }>()
</script>

<template>
  <div v-if="!items.length" class="empty">没有符合条件的记录。请调整搜索或分组。</div>
  <div v-else class="table-scroll"><table aria-label="业务记录">
    <thead><tr><th scope="col">记录名称</th><th scope="col">分组</th>
      <th v-for="field in fields" :key="field.key" scope="col">{{ field.label }} <small v-if="field.unit">{{ field.unit }}</small></th>
      <th scope="col">备注</th><th scope="col">操作</th>
    </tr></thead>
    <tbody><tr v-for="item in items" :key="item.id"><th scope="row">{{ item.name }}</th><td>{{ item.group }}</td>
      <td v-for="field in fields" :key="field.key">{{ item.values[field.key] }}</td><td>{{ item.note || '—' }}</td>
      <td class="row-actions">
        <AppButton class="small-button" :aria-label="'查看 ' + item.name + ' 的测值修订历史'" data-testid="record-history-button" @click="$emit('history', item)">测值历史</AppButton>
        <AppButton v-if="editable" class="small-button" :aria-label="'编辑 ' + item.name" data-testid="record-edit-button" @click="$emit('edit', item)">编辑</AppButton>
      </td></tr></tbody>
  </table></div>
</template>
