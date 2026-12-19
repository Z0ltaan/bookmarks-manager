import { ref, onMounted } from 'vue'

export interface BookmarkNode {
  id: string
  title: string
  url?: string
  children?: BookmarkNode[]
}

export function useBookmarks() {
  const tree = ref<BookmarkNode[]>([])
  const loading = ref(false)

  async function loadTree() {
    loading.value = true
    try {
      const nodes = await browser.bookmarks.getTree()
      tree.value = nodes as BookmarkNode[]
    } finally {
      loading.value = false
    }
  }

  async function updateBookmark(id: string, changes: { title?: string; url?: string }) {
    await browser.bookmarks.update(id, changes)
    await loadTree()
  }

  async function removeBookmark(id: string) {
    await browser.bookmarks.remove(id)
    await loadTree()
  }

  async function removeFolder(id: string) {
    await browser.bookmarks.removeTree(id)
    await loadTree()
  }

  onMounted(loadTree)

  return { tree, loading, loadTree, updateBookmark, removeBookmark, removeFolder }
}
