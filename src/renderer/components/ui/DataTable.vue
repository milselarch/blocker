<template>
  <div class="b-table" :class="{ 'is-loading': loading }">
    <div class="table-wrapper has-mobile-cards">
      <table class="table">
        <thead>
          <tr>
            <th
              v-for="column in columns"
              :key="column.key"
              :class="headerClasses(column)"
              @click="column.sortable ? toggleSort(column.key) : undefined"
            >
              <div class="th-wrap" :class="{ 'is-numeric': column.numeric }">
                {{ column.label }}
                <span
                  v-if="column.sortable && sortKey === column.key"
                  class="icon is-small"
                  :class="sortDirection === 'desc' ? 'is-desc' : 'is-asc'"
                ><i class="fas" :class="sortDirection === 'desc' ? 'fa-arrow-up' : 'fa-arrow-down'"></i></span>
              </div>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, index) in sortedRows" :key="rowKey(row, index)">
            <td
              v-for="column in columns"
              :key="column.key"
              :data-label="column.label"
              :class="[column.class, { 'has-text-right': column.numeric }]"
            >
              <slot :name="`cell-${column.key}`" :row="row" :value="row[column.key]">
                {{ row[column.key] }}
              </slot>
            </td>
          </tr>
        </tbody>
      </table>

      <LoadingOverlay :active="loading" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import LoadingOverlay from './LoadingOverlay.vue'

export interface TableColumn {
  key: string
  label: string
  class?: string
  sortable?: boolean
  numeric?: boolean
}

const props = withDefaults(defineProps<{
  rows: Array<Record<string, any>>
  columns: TableColumn[]
  loading?: boolean
  defaultSort?: string | null
  defaultSortDirection?: 'asc' | 'desc'
}>(), {
  loading: false,
  defaultSort: null,
  defaultSortDirection: 'desc'
})

const sortKey = ref<string | null>(props.defaultSort)
const sortDirection = ref<'asc' | 'desc'>(props.defaultSortDirection)

function toggleSort (key: string): void {
  if (sortKey.value === key) {
    sortDirection.value = sortDirection.value === 'desc' ? 'asc' : 'desc'
    return
  }

  sortKey.value = key
  sortDirection.value = 'desc'
}

function headerClasses (column: TableColumn): Record<string, boolean> {
  return {
    'is-sortable': column.sortable === true,
    'is-current-sort': sortKey.value === column.key
  }
}

const sortedRows = computed(() => {
  const key = sortKey.value
  if (key === null) { return props.rows }

  const factor = sortDirection.value === 'desc' ? -1 : 1
  return props.rows.slice().sort((left, right) => {
    const a = left[key]
    const b = right[key]

    if (typeof a === 'number' && typeof b === 'number') {
      return (a - b) * factor
    }

    return String(a).localeCompare(String(b)) * factor
  })
})

function rowKey (row: Record<string, any>, index: number): string | number {
  return row.pid ?? row.ID ?? index
}
</script>
