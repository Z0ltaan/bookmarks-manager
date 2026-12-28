<script setup lang="ts">
import { ref } from 'vue';

const props = defineProps<{
  placeholderText: string
  selectedFolderId: string
}>()

const emits = defineEmits<{
  (e: 'searchQueried', query: string): void
}>()

const input = ref('')

function onEnter() {
  emits('searchQueried', input.value)
}

function onClear() {
  input.value = ''
  emits('searchQueried', '')
}
</script>

<template>
  <div class="flex flex-col gap-3 p-4">
    <!-- Search input -->
    <div class="relative">
      <span class="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 text-sm pointer-events-none">
        🔍
      </span>
      <input
        v-model="input"
        type="text"
        :placeholder="placeholderText"
        @keyup.enter="onEnter"
        class="w-full border border-neutral-600 bg-neutral-800 text-neutral-100 placeholder-neutral-500
               rounded-md pl-9 pr-9 py-2 text-sm
               focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500
               transition-colors"
      />
      <!-- Clear button -->
      <button
        v-if="input"
        @click="onClear"
        class="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-200
               text-sm px-1.5 rounded hover:bg-neutral-700 transition-colors"
        title="Clear"
      >
        ✕
      </button>
    </div>
  </div>
</template>
