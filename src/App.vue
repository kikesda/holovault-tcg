<script setup>
import { ref } from 'vue'
import { RouterView } from 'vue-router'
import Navbar from '@/components/Navbar.vue'
import GlobalSearchModal from '@/components/GlobalSearchModal.vue'

const isSearchOpen = ref(false)
</script>

<template>
  <div class="min-h-screen bg-[#0B0E14] text-slate-100 font-sans selection:bg-amber-500/30">
    <Navbar @open-search="isSearchOpen = true" />

    <main class="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <RouterView />
    </main>

    <GlobalSearchModal
      :is-open="isSearchOpen"
      @open="isSearchOpen = true"
      @close="isSearchOpen = false"
    />
  </div>
</template>
