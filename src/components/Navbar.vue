<script setup>
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useVaultStore } from '@/stores/vault'

defineEmits(['open-search'])

const vault = useVaultStore()

const games = [
  { id: 'pokemon', name: 'Pokémon TCG', active: true },
  { id: 'onepiece', name: 'One Piece', active: false, badge: 'Pronto' },
  { id: 'lorcana', name: 'Disney Lorcana', active: false, badge: 'Pronto' },
  { id: 'mtg', name: 'Magic: The Gathering', active: false, badge: 'Pronto' },
]

const activeGame = ref('pokemon')
</script>

<template>
  <header class="sticky top-0 z-50 border-b border-slate-800/80 bg-[#0F131C]/95 backdrop-blur-md">
    <div class="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
      <!-- Logo -->
      <RouterLink to="/" class="flex items-center gap-3 group shrink-0">
        <div
          class="relative flex h-11 w-9 items-center justify-center rounded-lg bg-[#0C1018] shadow-lg shadow-amber-500/15 group-hover:scale-105 transition duration-200"
        >
          <svg
            class="h-full w-full"
            viewBox="0 0 36 44"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient
                id="hvRimGold"
                x1="0"
                y1="0"
                x2="36"
                y2="44"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stop-color="#FDE68A" />
                <stop offset="35%" stop-color="#F59E0B" />
                <stop offset="70%" stop-color="#D97706" />
                <stop offset="100%" stop-color="#B45309" />
              </linearGradient>
              <linearGradient
                id="hvLabelGold"
                x1="4"
                y1="4"
                x2="32"
                y2="13"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stop-color="#FEF3C7" />
                <stop offset="50%" stop-color="#F59E0B" />
                <stop offset="100%" stop-color="#D97706" />
              </linearGradient>
              <linearGradient
                id="hvVGold"
                x1="18"
                y1="20"
                x2="29"
                y2="34"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stop-color="#FBBF24" />
                <stop offset="100%" stop-color="#F59E0B" />
              </linearGradient>
            </defs>

            <rect
              x="0.8"
              y="0.8"
              width="34.4"
              height="42.4"
              rx="3.8"
              fill="#0F131C"
              stroke="url(#hvRimGold)"
              stroke-width="1.4"
            />
            <rect
              x="2.5"
              y="2.5"
              width="31"
              height="39"
              rx="2.6"
              stroke="#D97706"
              stroke-opacity="0.45"
              stroke-width="0.7"
            />

            <rect x="4" y="4" width="28" height="9.2" rx="1.6" fill="url(#hvLabelGold)" />
            <rect
              x="4.8"
              y="4.8"
              width="26.4"
              height="7.6"
              rx="1"
              stroke="#FFFFFF"
              stroke-opacity="0.35"
              stroke-width="0.6"
            />
            <text
              x="6.5"
              y="10.6"
              fill="#0F131C"
              font-family="system-ui, -apple-system, sans-serif"
              font-size="5.6"
              font-weight="900"
            >
              10
            </text>
            <text
              x="14.2"
              y="8.3"
              fill="#0F131C"
              font-family="system-ui, -apple-system, sans-serif"
              font-size="2.3"
              font-weight="800"
            >
              GEM
            </text>
            <text
              x="14.2"
              y="11.1"
              fill="#0F131C"
              font-family="system-ui, -apple-system, sans-serif"
              font-size="2.3"
              font-weight="800"
            >
              MINT
            </text>
            <path
              d="M27.8 5.6L28.5 7.9L30.8 8.6L28.5 9.3L27.8 11.6L27.1 9.3L24.8 8.6L27.1 7.9L27.8 5.6Z"
              fill="#FFFBEB"
            />

            <rect
              x="4"
              y="15"
              width="28"
              height="25"
              rx="2"
              fill="#090D15"
              stroke="#1E293B"
              stroke-width="0.8"
            />
            <rect
              x="5"
              y="16"
              width="26"
              height="23"
              rx="1.4"
              stroke="#F59E0B"
              stroke-opacity="0.2"
              stroke-width="0.6"
            />

            <path
              d="M8.5 20.5H11.5V26H16.2V20.5H19.2V34.5H16.2V28.7H11.5V34.5H8.5V20.5Z"
              fill="#FFFFFF"
            />
            <path
              d="M18.6 20.5H21.9L24.3 30.2L26.7 20.5H30L25.9 34.5H22.7L18.6 20.5Z"
              fill="url(#hvVGold)"
            />
          </svg>
        </div>
        <div>
          <span class="text-lg font-extrabold tracking-tight text-white">
            Holo<span
              class="bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent"
              >Vault</span
            >
          </span>
          <p class="text-[10px] font-medium uppercase tracking-widest text-slate-400">
            Multi-TCG Portfolio
          </p>
        </div>
      </RouterLink>

      <!-- Barra de búsqueda global activable -->
      <div class="hidden md:flex flex-1 max-w-md mx-4">
        <button
          type="button"
          @click="$emit('open-search')"
          class="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-[#161B26] px-3.5 py-2 text-xs text-slate-400 hover:border-amber-500/50 hover:text-slate-200 transition cursor-pointer"
        >
          <span class="flex items-center gap-2">
            <svg class="h-3.5 w-3.5 text-slate-500" viewBox="0 0 20 20" fill="currentColor">
              <path
                fill-rule="evenodd"
                d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
                clip-rule="evenodd"
              />
            </svg>
            <span>Buscar cartas, expansiones o colecciones...</span>
          </span>
          <kbd class="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-400"
            >⌘K</kbd
          >
        </button>
      </div>

      <!-- Controles derecha -->
      <div class="flex items-center gap-2.5">
        <button
          type="button"
          @click="$emit('open-search')"
          class="flex md:hidden items-center justify-center rounded-xl border border-slate-800 bg-[#161B26] p-2 text-slate-300 hover:border-amber-500/50 cursor-pointer"
          title="Buscar"
        >
          <svg class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path
              fill-rule="evenodd"
              d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
              clip-rule="evenodd"
            />
          </svg>
        </button>

        <div
          class="flex items-center rounded-xl border border-slate-800 bg-[#161B26] p-0.5 text-xs font-bold"
        >
          <button
            type="button"
            @click="vault.setCurrency('EUR')"
            :class="[
              'rounded-lg px-2.5 py-1.5 transition cursor-pointer',
              vault.currency === 'EUR'
                ? 'bg-slate-800 text-amber-300 shadow'
                : 'text-slate-400 hover:text-slate-200',
            ]"
          >
            € EUR
          </button>
          <button
            type="button"
            @click="vault.setCurrency('USD')"
            :class="[
              'rounded-lg px-2.5 py-1.5 transition cursor-pointer',
              vault.currency === 'USD'
                ? 'bg-slate-800 text-emerald-300 shadow'
                : 'text-slate-400 hover:text-slate-200',
            ]"
          >
            $ USD
          </button>
        </div>

        <RouterLink
          to="/vault"
          class="flex items-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm font-semibold text-amber-300 hover:bg-amber-500/20 transition"
        >
          <span>My Cards</span>
          <span class="rounded-md bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-200">
            {{ vault.formatPrice(vault.totalValue) }}
          </span>
        </RouterLink>
      </div>
    </div>

    <!-- Selector de Universos TCG -->
    <div class="border-t border-slate-800/60 bg-[#0C1018]">
      <div class="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6">
        <button
          v-for="game in games"
          :key="game.id"
          @click="activeGame = game.id"
          :class="[
            'flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition cursor-pointer',
            activeGame === game.id
              ? 'bg-slate-800 text-white border border-slate-700 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40',
          ]"
        >
          <span
            :class="[
              'h-2 w-2 rounded-full',
              game.active ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-slate-600',
            ]"
          ></span>
          <span>{{ game.name }}</span>
          <span
            v-if="game.badge"
            class="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400"
          >
            {{ game.badge }}
          </span>
        </button>
      </div>
    </div>
  </header>
</template>
