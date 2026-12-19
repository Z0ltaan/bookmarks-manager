<script setup lang="ts">
import SidebarFolder from './SidebarFolder.vue'
import type { BookmarkNode } from '../composables/useBookmarks'

defineProps<{
  folders: BookmarkNode[]
  selectedId: string
}>()

const emit = defineEmits<{
  (e: 'select', id: string): void
}>()
</script>

<template>
  <aside class="select-none w-84 bg-neutral-800 border-r-2 border-neutral-600 border-2 flex flex-col h-screen overflow-y-auto">
    <div class="p-2 flex-1">
      <SidebarFolder v-for="folder in folders" :key="folder.id" :node="folder" :selectedId="selectedId"
        @select="(id: string) => emit('select', id)" />
    </div>
  </aside>
</template>
