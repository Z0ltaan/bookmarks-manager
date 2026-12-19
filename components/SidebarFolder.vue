<script setup lang="ts">
import { ref, computed } from 'vue'
import type { BookmarkNode } from '../composables/useBookmarks'

const props = defineProps<{
  node: BookmarkNode
  selectedId: string
}>()

const emit = defineEmits<{
  (e: 'select', id: string): void
}>()

const isExpanded = ref(true)

// just folders remain
const subFolders = computed(() => {
  return (props.node.children || []).filter((child) => !child.url)
})

const isSelected = computed(() => props.selectedId === props.node.id)

function toggle() {
  if (subFolders.value.length > 0) {
    isExpanded.value = !isExpanded.value
  }
}
</script>

<template>
  <div>
    <div
      class="flex items-center gap-1 py-1.5 px-2 cursor-pointer rounded select-none transition-colors group"
      :class="isSelected ? 'bg-green-600 text-white' : 'hover:bg-neutral-800 text-neutral-300'"
      @click="emit('select', node.id)"
    >
      <!-- Arrow -->
      <span 
        class="w-4 h-4 flex items-center justify-center text-[10px]"
        :class="{ 'opacity-0': subFolders.length === 0 }"
        @click.stop="toggle"
      >
        {{ isExpanded ? '▼' : '▶' }}
      </span>
      
      <!-- Folder icon -->
      <!-- <span class="text-yellow-500 text-sm">📁</span> -->
      
      <!-- Title -->
      <span class="text-sm truncate flex-1" :title="node.title">
        {{ node.title || '(no title)' }}
      </span>
    </div>

    <!-- Inner folders -->
    <div v-if="isExpanded && subFolders.length > 0" class="pl-4 ml-2 border-l border-neutral-700">
      <SidebarFolder
        v-for="folder in subFolders"
        :key="folder.id"
        :node="folder"
        :selectedId="selectedId"
        @select="(id) => emit('select', id)"
      />
    </div>
  </div>
</template>
