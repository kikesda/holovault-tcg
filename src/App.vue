<script setup>
import { ref } from 'vue'
import { RouterView } from 'vue-router'
import Navbar from '@/components/Navbar.vue'
import GlobalSearchModal from '@/components/GlobalSearchModal.vue'

const isSearchOpen = ref(false)
</script>

<template>
  <div
    class="relative min-h-screen bg-[#0B0E14] text-slate-100 font-sans selection:bg-amber-500/30 overflow-x-hidden"
  >
    <!-- Resplandor dorado superior sutil hasta Expansiones Oficiales -->
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-x-0 top-0 h-[680px]"
      style="
        background: radial-gradient(
          ellipse 120% 62% at 50% 12%,
          rgba(245, 158, 11, 0.16) 0%,
          rgba(217, 119, 6, 0.07) 45%,
          rgba(11, 14, 20, 0) 78%
        );
      "
    ></div>

    <div class="relative z-10">
      <Navbar @open-search="isSearchOpen = true" />

      <main class="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <RouterView />
      </main>
    </div>

    <GlobalSearchModal
      :is-open="isSearchOpen"
      @open="isSearchOpen = true"
      @close="isSearchOpen = false"
    />
  </div>
</template>
