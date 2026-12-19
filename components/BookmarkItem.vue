<script setup lang="ts">
import { ref, computed } from 'vue'
import type { BookmarkNode } from '../composables/useBookmarks'

const props = defineProps<{
  node: BookmarkNode
  selectedFolderId: string
  selectedItems: Set<string>
}>()

const emit = defineEmits<{
  (e: 'edit', id: string, title: string, url?: string): void
  (e: 'remove', id: string, isFolder: boolean): void
  (e: 'changeCurrentFolder', id: string): void
  (e: 'select', id: string, ctrlKey: boolean, shiftKey: boolean): void
  (e: 'contextmenu', id: string, x: number, y: number): void
}>()

const isSelected = computed(() => props.selectedItems.has(props.node.id))
const editing = ref(false)
const editTitle = ref(props.node.title)
const editUrl = ref(props.node.url ?? '')
const isFolder = !props.node.url

// favicon via Google public API
const faviconUrl = computed(() => {
  if (!props.node.url) return ''
  try {
    const domain = new URL(props.node.url).hostname
    return `https://www.google.com/s2/favicons?domain=${domain}&sz=32`
  } catch {
    return ''
  }
})

const imgError = ref(false)

function startEdit() {
  editing.value = true
  editTitle.value = props.node.title
  editUrl.value = props.node.url ?? ''
}

function saveEdit() {
  emit('edit', props.node.id, editTitle.value, props.node.url ? editUrl.value : undefined)
  editing.value = false
}

function cancelEdit() {
  editing.value = false
}

async function openInNewTab() {
  if (props.node.url) {
    await browser.tabs.create({ url: props.node.url })
  }
}

function handleClick(e: MouseEvent) {
  emit('select', props.node.id, e.ctrlKey || e.metaKey, e.shiftKey)
}

function handleDblClick() {
  if (isFolder) {
    emit('changeCurrentFolder', props.node.id)
  } else if (!editing.value) {
    openInNewTab()
  }
}

function handleContextMenu(e: MouseEvent) {
  e.preventDefault()
  emit('contextmenu', props.node.id, e.clientX, e.clientY)
}
</script>

<template>
  <div
    class="flex items-center gap-3 px-3 rounded-md group transition-colors border border-transparent cursor-default"
    :class="isSelected ? 'bg-green-600 text-white' : 'hover:bg-neutral-800 text-neutral-300'"
    @click="handleClick"
    @dblclick="handleDblClick"
    @contextmenu="handleContextMenu"
  >
    <template v-if="editing">
      <div class="flex items-center gap-2 flex-1" @click.stop>
        <input
          v-model="editTitle"
          class="border border-neutral-600 bg-neutral-700 text-white rounded px-2 text-sm flex-1 outline-none focus:border-blue-500"
        />
        <input
          v-if="node.url"
          v-model="editUrl"
          class="border border-neutral-600 bg-neutral-700 text-white rounded px-2 text-sm flex-1 outline-none focus:border-blue-500"
        />
        <button @click="saveEdit" class="text-green-500 text-xs font-medium px-2 hover:underline">Save</button>
        <button @click="cancelEdit" class="text-neutral-400 text-xs px-2 hover:underline">Cancel</button>
      </div>
    </template>

    <template v-else class="select-none">
      <!-- icon -->
      <div class="w-3 h-3 flex items-center justify-center shrink-0">
        <span v-if="isFolder" class="text-yellow-500 text-lg">📁</span>
        <img
          v-else-if="faviconUrl && !imgError"
          :src="faviconUrl"
          class="w-3 h-3 rounded-sm"
          @error="imgError = true"
          alt="icon"
        />
        <span v-else class="text-blue-400 text-sm"></span>
      </div>

      <!-- Name -->
      <span class="select-none flex-1 text-sm text-neutral-200 truncate" :title="node.url || node.title">
        {{ node.title || '(no title)' }}
      </span>

      <!-- Action buttons -->
      <div class="select-none opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
        <button
          @click.stop="startEdit"
          class="text-blue-400 text-sm px-1 hover:bg-neutral-700 rounded"
          title="Edit"
        >✎</button>
        <button
          @click.stop="emit('remove', node.id, isFolder)"
          class="text-red-400 text-sm px-1 hover:bg-neutral-700 rounded"
          title="Delete"
        >✕</button>
      </div>
    </template>
  </div>
</template>
