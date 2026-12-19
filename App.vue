<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useBookmarks, type BookmarkNode } from './composables/useBookmarks'
import Sidebar from './components/Sidebar.vue'
import BookmarkItem from './components/BookmarkItem.vue'

const { tree, loading, updateBookmark, removeBookmark, removeFolder } = useBookmarks()

const rootNodes = computed(() => tree.value[0]?.children || [])

// default folder = Bookmarks Toolbar
const selectedFolderId = ref('toolbar_____')

// --- Multi-selection state ---
const selectedItems = ref<Set<string>>(new Set())
const anchorId = ref<string | null>(null)

function findFolderById(nodes: BookmarkNode[], id: string): BookmarkNode | null {
  for (const node of nodes) {
    if (node.id === id) return node
    if (node.children) {
      const found = findFolderById(node.children, id)
      if (found) return found
    }
  }
  return null
}

const currentFolder = computed(() => {
  if (!selectedFolderId.value) return null
  return findFolderById(tree.value, selectedFolderId.value)
})

const currentItems = computed(() => currentFolder.value?.children || [])

function selectFolder(id: string) {
  selectedFolderId.value = id
  selectedItems.value = new Set()
  anchorId.value = null
  contextMenu.value = null
}

// --- Selection logic (single / ctrl-toggle / shift-range) ---
function handleSelection(id: string, ctrlKey: boolean, shiftKey: boolean) {
  if (shiftKey && anchorId.value) {
    // Range select from anchor → clicked item
    const ids = currentItems.value.map(i => i.id)
    const anchorIdx = ids.indexOf(anchorId.value)
    const targetIdx = ids.indexOf(id)
    if (anchorIdx !== -1 && targetIdx !== -1) {
      const [start, end] = anchorIdx < targetIdx ? [anchorIdx, targetIdx] : [targetIdx, anchorIdx]
      const next = new Set(selectedItems.value)
      for (const itemId of ids.slice(start, end + 1)) next.add(itemId)
      selectedItems.value = next
    }
  } else if (ctrlKey) {
    // Toggle individual
    const next = new Set(selectedItems.value)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    selectedItems.value = next
    anchorId.value = id
  } else {
    // Single select
    selectedItems.value = new Set([id])
    anchorId.value = id
  }
}

function clearSelection() {
  selectedItems.value = new Set()
  anchorId.value = null
  contextMenu.value = null
}

function handleEdit(id: string, title: string, url?: string) {
  const changes: { title?: string; url?: string } = { title }
  if (url !== undefined) changes.url = url
  updateBookmark(id, changes)
}

function handleRemove(id: string, isFolder: boolean) {
  if (!confirm(`Delete ${isFolder ? 'folder (with all its contents)' : 'bookmark'}?`)) return
  isFolder ? removeFolder(id) : removeBookmark(id)
}

// --- Context menu ---
const contextMenu = ref<{ x: number; y: number; nodeId: string } | null>(null)

const contextNode = computed(() => {
  if (!contextMenu.value) return null
  return currentItems.value.find(i => i.id === contextMenu.value!.nodeId) || null
})

const selectedBookmarkCount = computed(
  () => currentItems.value.filter(i => selectedItems.value.has(i.id) && i.url).length
)

function handleContextMenu(nodeId: string, x: number, y: number) {
  // Right-click on an unselected item → select just that item
  if (!selectedItems.value.has(nodeId)) {
    selectedItems.value = new Set([nodeId])
    anchorId.value = nodeId
  }
  // Clamp menu inside viewport
  const menuW = 200
  const menuH = 130
  const cx = Math.min(x, window.innerWidth - menuW)
  const cy = Math.min(y, window.innerHeight - menuH)
  contextMenu.value = { x: cx, y: cy, nodeId }
}

function closeContextMenu() {
  contextMenu.value = null
}

function collectUrls(node: BookmarkNode): string[] {
  if (node.url) return [node.url]
  return (node.children || []).flatMap(collectUrls)
}

async function openSelected() {
  const items = currentItems.value.filter(i => selectedItems.value.has(i.id) && i.url)
  for (const item of items) {
    await browser.tabs.create({ url: item.url! })
  }
  closeContextMenu()
}

async function openFolderContents() {
  if (!contextNode.value) return
  for (const url of collectUrls(contextNode.value)) {
    await browser.tabs.create({ url })
  }
  closeContextMenu()
}

// Close menu on outside click / Escape
function handleDocClick() {
  if (contextMenu.value) closeContextMenu()
}
function handleEsc(e: KeyboardEvent) {
  if (e.key === 'Escape') closeContextMenu()
}

onMounted(() => {
  document.addEventListener('click', handleDocClick)
  document.addEventListener('keydown', handleEsc)
})
onUnmounted(() => {
  document.removeEventListener('click', handleDocClick)
  document.removeEventListener('keydown', handleEsc)
})
</script>

<template>
  <div class="flex h-screen bg-neutral-800 text-neutral-100 font-sans overflow-hidden">
    <!-- Sidebar with folders -->
    <Sidebar v-if="!loading" :folders="rootNodes" :selectedId="selectedFolderId" @select="selectFolder" />

    <!-- Main area -->
    <main class="flex-1 flex flex-col h-full overflow-hidden">
      <div class="flex-1 overflow-y-auto p-4">
        <div v-if="loading" class="text-center py-8 text-neutral-400">Loading…</div>

        <div v-else-if="currentFolder" class="max-w-4xl mx-auto flex flex-col gap-4">
          <div class="flex flex-col gap-1">
            <div v-if="currentItems.length === 0" class="text-center text-neutral-500 py-8 text-sm">
              No content in this folder
            </div>

            <BookmarkItem v-for="item in currentItems" :key="item.id" :node="item" :selectedFolderId="selectedFolderId"
              :selectedItems="selectedItems" @edit="handleEdit" @remove="handleRemove"
              @changeCurrentFolder="selectFolder" @select="handleSelection" @contextmenu="handleContextMenu" />
          </div>
        </div>
      </div>
    </main>

    <!-- Context menu -->
    <div v-if="contextMenu"
      class="fixed z-50 min-w-[180px] bg-neutral-800 border border-neutral-600 rounded-md shadow-xl py-1 text-sm"
      :style="{ left: contextMenu.x + 'px', top: contextMenu.y + 'px' }" @click.stop>
      <button v-if="selectedBookmarkCount > 0" @click="openSelected"
        class="w-full text-left px-4 py-1.5 hover:bg-neutral-700 text-neutral-200">
        Open All ({{ selectedBookmarkCount }})
      </button>

      <button v-if="contextNode && !contextNode.url" @click="openFolderContents"
        class="w-full text-left px-4 py-1.5 hover:bg-neutral-700 text-neutral-200">
        Open All in Folder
      </button>

      <button @click="clearSelection" class="w-full text-left px-4 py-1.5 hover:bg-neutral-700 text-neutral-200">
        Clear Selection
      </button>
    </div>
  </div>
</template>
