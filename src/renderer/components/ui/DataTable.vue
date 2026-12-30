<template>
  <div class="data-table" :class="{ 'is-loading': loading }">
    <table class="table is-fullwidth">
      <thead>
        <tr>
          <th
            v-for="column in columns"
            :key="column.key"
            :class="column.class"
            :style="column.width ? { width: column.width } : undefined"
            @click="column.sortable ? toggleSort(column.key) : undefined"
          >
            {{ column.label }}
            <span v-if="column.sortable && sortKey === column.key" class="sort-marker">
              {{ sortDirection === 'desc' ? '▾' : '▴' }}
            </span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, index) in sortedRows" :key="rowKey(row, index)">
          <td v-for="column in columns" :key="column.key" :class="column.class">
            <slot :name="`cell-${column.key}`" :row="row" :value="row[column.key]">
              {{ row[column.key] }}
            </slot>
          </td>
        </tr>
        <tr v-if="sortedRows.length === 0 && !loading">
          <td :colspan="columns.length" class="empty">
            <slot name="empty">Nothing here yet.</slot>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

export interface TableColumn {
  key: string
  label: string
  class?: string
  width?: string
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

<style lang="scss" scoped>
.data-table {
  position: relative;

  &.is-loading {
    opacity: 0.5;
  }
}

th.sortable {
  cursor: pointer;
}

th {
  font-family: 'Abel';
}

.sort-marker {
  margin-left: 0.25rem;
}

td.empty {
  color: #999;
  text-align: center;
  padding: 1rem;
}
</style>
