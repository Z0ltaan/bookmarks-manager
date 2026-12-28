import { ref, onMounted } from "vue";

export interface BookmarkNode {
  id: string;
  title: string;
  url?: string;
  children?: BookmarkNode[];
}

export function useBookmarks() {
  const tree = ref<BookmarkNode[]>([]);
  // null = not searching; array = active search results
  const searchResults = ref<BookmarkNode[] | null>(null);
  const lastQuery = ref("");
  const loading = ref(false);

  function setLoading(isLoading: boolean) {
    loading.value = isLoading;
  }

  function withLoading(
    fn: (...args: any[]) => void | Promise<void>,
  ): (...args: any[]) => Promise<void> {
    return async (...args: any[]) => {
      setLoading(true);
      try {
        await fn(...args);
      } finally {
        setLoading(false);
      }
    };
  }

  const loadTree = withLoading(async function () {
    const nodes = await browser.bookmarks.getTree();
    tree.value = nodes as BookmarkNode[];
  });

  // Re-run the active search so search results stay fresh after mutations
  async function refreshSearch() {
    if (!lastQuery.value) {
      searchResults.value = null;
      return;
    }
    searchResults.value = (await browser.bookmarks.search(
      lastQuery.value,
    )) as BookmarkNode[];
  }

  async function updateBookmark(
    id: string,
    changes: { title?: string; url?: string },
  ) {
    await browser.bookmarks.update(id, changes);
    await loadTree();
    await refreshSearch();
  }

  async function removeBookmark(id: string) {
    await browser.bookmarks.remove(id);
    await loadTree();
    await refreshSearch();
  }

  async function removeFolder(id: string) {
    await browser.bookmarks.removeTree(id);
    await loadTree();
    await refreshSearch();
  }

  async function searchBookmarks(query: string) {
    lastQuery.value = query.trim();
    if (!lastQuery.value) {
      searchResults.value = null;
      return;
    }
    await withLoading(async () => {
      searchResults.value = (await browser.bookmarks.search(
        lastQuery.value,
      )) as BookmarkNode[];
    })();
  }

  function clearSearch() {
    lastQuery.value = "";
    searchResults.value = null;
  }

  onMounted(loadTree);

  return {
    tree,
    searchResults,
    loading,
    loadTree,
    updateBookmark,
    removeBookmark,
    removeFolder,
    searchBookmarks,
    clearSearch,
  };
}
