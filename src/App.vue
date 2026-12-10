<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { RouterLink, RouterView, useRouter } from 'vue-router'
import { useVaultStore } from '@/stores/vault'

const router = useRouter()
const vault = useVaultStore()

const games = [
  { id: 'pokemon', name: 'Pokémon TCG', active: true },
  { id: 'onepiece', name: 'One Piece', active: false, badge: 'Pronto' },
  { id: 'lorcana', name: 'Disney Lorcana', active: false, badge: 'Pronto' },
  { id: 'mtg', name: 'Magic: The Gathering', active: false, badge: 'Pronto' },
]

const activeGame = ref('pokemon')

// Estado del Buscador Global (⌘K / Ctrl+K)
const isSearchOpen = ref(false)
const globalQuery = ref('')
const searchInputRef = ref(null)

const allSets = ref([])
const setsLoaded = ref(false)
const apiCardResults = ref([])
const searchingCards = ref(false)
let debounceTimer = null

const loadSetsCache = async () => {
  if (setsLoaded.value) return
  try {
    const res = await fetch('https://api.tcgdex.net/v2/en/sets')
    const data = await res.json()
    allSets.value = Array.isArray(data) ? data.reverse() : []
    setsLoaded.value = true
  } catch (err) {
    console.error('Error cargando sets para buscador:', err)
  }
}

const openGlobalSearch = async () => {
  isSearchOpen.value = true
  loadSetsCache()
  await nextTick()
  searchInputRef.value?.focus()
}

const closeGlobalSearch = () => {
  isSearchOpen.value = false
  globalQuery.value = ''
  apiCardResults.value = []
}

const handleKeydown = (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    if (isSearchOpen.value) {
      closeGlobalSearch()
    } else {
      openGlobalSearch()
    }
  } else if (e.key === 'Escape' && isSearchOpen.value) {
    closeGlobalSearch()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
})

// Mapa rápido setId -> Nombre real de la expansión
const setNamesMap = computed(() => {
  const map = new Map()
  allSets.value.forEach((s) => map.set(s.id.toLowerCase(), s.name))
  return map
})

const getSetLabel = (cardId) => {
  const parts = String(cardId || '').split('-')
  const setId = parts.length > 1 ? parts.slice(0, -1).join('-') : ''
  const fullName = setNamesMap.value.get(setId.toLowerCase())
  return fullName ? `${fullName} (${setId.toUpperCase()})` : setId.toUpperCase()
}

// 1. Coincidencias en My Collection
const matchingVaultCards = computed(() => {
  const q = globalQuery.value.trim().toLowerCase()
  if (!q) return []
  return vault.cards
    .filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        String(c.setName || '')
          .toLowerCase()
          .includes(q) ||
        String(c.localId || '')
          .toLowerCase()
          .includes(q),
    )
    .slice(0, 6)
})

// 2. Coincidencias en Expansiones
const matchingSets = computed(() => {
  const q = globalQuery.value.trim().toLowerCase()
  if (!q) return allSets.value.slice(0, 5)
  return allSets.value
    .filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        String(s.id || '')
          .toLowerCase()
          .includes(q),
    )
    .slice(0, 6)
})

// 3. Búsqueda inteligente en TCGdex
watch(globalQuery, (newVal) => {
  clearTimeout(debounceTimer)
  const raw = newVal.trim()

  if (raw.length < 2) {
    apiCardResults.value = []
    searchingCards.value = false
    return
  }

  searchingCards.value = true
  debounceTimer = setTimeout(async () => {
    try {
      const tokens = raw.toLowerCase().split(/\s+/)
      const nameQuery = tokens.filter((t) => !/^\d+$/.test(t)).join(' ') || raw

      const res = await fetch(
        'https://api.tcgdex.net/v2/en/cards?name=' + encodeURIComponent(nameQuery),
      )
      const data = await res.json()

      if (Array.isArray(data)) {
        const numberTokens = tokens.filter((t) => /^\d+$/.test(t))
        let filtered = data

        if (numberTokens.length > 0) {
          filtered = data.filter((c) =>
            numberTokens.every((num) =>
              String(c.localId || '')
                .toLowerCase()
                .includes(num),
            ),
          )
        }

        filtered.sort((a, b) => {
          const hasImgA = a.image ? 1 : 0
          const hasImgB = b.image ? 1 : 0
          return hasImgB - hasImgA
        })

        apiCardResults.value = filtered
      } else {
        apiCardResults.value = []
      }
    } catch {
      apiCardResults.value = []
    } finally {
      searchingCards.value = false
    }
  }, 300)
})

const goToSet = (setId) => {
  closeGlobalSearch()
  router.push('/set/' + setId)
}

const goToVault = () => {
  closeGlobalSearch()
  router.push('/vault')
}

const goToCardInSet = (card) => {
  const parts = String(card.id || '').split('-')
  const setId = parts.length > 1 ? parts.slice(0, -1).join('-') : ''
  const cardName = card.name
  closeGlobalSearch()
  if (setId) {
    router.push({ path: '/set/' + setId, query: { search: cardName } })
  }
}
</script>
<template>
  <div class="min-h-screen bg-[#0B0E14] text-slate-100 font-sans selection:bg-amber-500/30">
    <!-- Barra Superior -->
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

              <!-- Borde exterior doble dorado -->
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

              <!-- Etiqueta superior 10 GEM MINT -->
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
              <!-- Destello 4 puntas -->
              <path
                d="M27.8 5.6L28.5 7.9L30.8 8.6L28.5 9.3L27.8 11.6L27.1 9.3L24.8 8.6L27.1 7.9L27.8 5.6Z"
                fill="#FFFBEB"
              />

              <!-- Ventana interior oscura -->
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

              <!-- Monograma HV geométrico (H blanca + V ámbar) -->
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
            @click="openGlobalSearch"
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
            @click="openGlobalSearch"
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

    <main class="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <RouterView />
    </main>

    <!-- Modal Buscador Global -->
    <Teleport to="body">
      <div
        v-if="isSearchOpen"
        @click.self="closeGlobalSearch"
        class="fixed inset-0 z-[9999] flex items-start justify-center bg-black/80 p-4 pt-14 sm:pt-20 backdrop-blur-sm"
      >
        <div
          class="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-700 bg-[#131824] shadow-2xl"
        >
          <div class="flex items-center gap-3 border-b border-slate-800 px-4 py-3.5">
            <svg class="h-5 w-5 shrink-0 text-amber-400" viewBox="0 0 20 20" fill="currentColor">
              <path
                fill-rule="evenodd"
                d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
                clip-rule="evenodd"
              />
            </svg>
            <input
              ref="searchInputRef"
              v-model="globalQuery"
              type="text"
              placeholder="Ej: Charizard, Charizard 006, Charizard ex, 151..."
              class="w-full bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none"
            />
            <button
              type="button"
              @click="closeGlobalSearch"
              class="rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-mono text-slate-400 hover:text-white cursor-pointer"
            >
              ESC
            </button>
          </div>

          <div class="max-h-[68vh] overflow-y-auto divide-y divide-slate-800/70">
            <!-- 1. En My Collection -->
            <div v-if="matchingVaultCards.length > 0" class="p-3">
              <p class="px-2 pb-2 text-[10px] font-bold uppercase tracking-wider text-amber-400">
                En tu colección (My Collection)
              </p>
              <div class="space-y-1">
                <button
                  v-for="item in matchingVaultCards"
                  :key="item.vaultKey || item.id"
                  type="button"
                  @click="goToVault"
                  class="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-slate-800/70 transition cursor-pointer"
                >
                  <div class="flex items-center gap-3 min-w-0">
                    <img
                      v-if="item.image"
                      :src="item.image"
                      :alt="item.name"
                      class="h-10 w-7 rounded object-cover shrink-0"
                    />
                    <div class="min-w-0">
                      <p class="truncate text-xs font-semibold text-white">
                        {{ item.name }}
                        <span class="ml-1 text-[10px] text-slate-400">x{{ item.quantity }}</span>
                      </p>
                      <p class="truncate text-[11px] text-slate-400">
                        {{ item.setName }} · {{ item.languageFlag }} {{ item.language }} ·
                        {{ item.conditionTag }}
                      </p>
                    </div>
                  </div>
                  <span class="shrink-0 text-xs font-bold text-emerald-400">
                    {{ vault.formatPrice(item.price * item.quantity) }}
                  </span>
                </button>
              </div>
            </div>

            <!-- 2. Expansiones -->
            <div v-if="matchingSets.length > 0" class="p-3">
              <p class="px-2 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {{ globalQuery.trim() ? 'Expansiones coincidentes' : 'Expansiones recientes' }}
              </p>
              <div class="space-y-1">
                <button
                  v-for="set in matchingSets"
                  :key="set.id"
                  type="button"
                  @click="goToSet(set.id)"
                  class="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-slate-800/70 transition cursor-pointer"
                >
                  <div class="flex items-center gap-3 min-w-0">
                    <img
                      v-if="set.logo"
                      :src="set.logo + '.png'"
                      :alt="set.name"
                      class="h-7 w-16 object-contain shrink-0"
                    />
                    <div class="min-w-0">
                      <p class="truncate text-xs font-semibold text-white">{{ set.name }}</p>
                      <p class="text-[10px] text-slate-400 uppercase">{{ set.id }}</p>
                    </div>
                  </div>
                  <span class="text-xs text-amber-400 font-semibold">Abrir set →</span>
                </button>
              </div>
            </div>

            <!-- 3. Cartas en el catálogo global -->
            <div v-if="globalQuery.trim().length >= 2" class="p-3">
              <div class="flex items-center justify-between px-2 pb-2">
                <p class="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  Catálogo Global Pokémon TCG
                  <span v-if="apiCardResults.length > 0" class="ml-1 text-slate-400">
                    ({{ apiCardResults.length }} resultados)
                  </span>
                </p>
                <span v-if="searchingCards" class="text-[10px] text-slate-400 animate-pulse">
                  Buscando...
                </span>
              </div>

              <div
                v-if="!searchingCards && apiCardResults.length === 0"
                class="px-3 py-4 text-center text-xs text-slate-500"
              >
                No se encontraron cartas con "{{ globalQuery }}"
              </div>

              <div v-else class="grid grid-cols-1 gap-1 sm:grid-cols-2">
                <button
                  v-for="card in apiCardResults"
                  :key="card.id"
                  type="button"
                  @click="goToCardInSet(card)"
                  class="flex items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-slate-800/70 transition cursor-pointer"
                >
                  <img
                    v-if="card.image"
                    :src="card.image + '/low.png'"
                    :alt="card.name"
                    loading="lazy"
                    class="h-11 w-8 rounded object-cover bg-slate-900 shrink-0"
                  />
                  <div
                    v-else
                    class="flex h-11 w-8 items-center justify-center rounded border border-slate-700 bg-slate-800 text-[9px] font-bold text-slate-400 shrink-0"
                  >
                    TCG
                  </div>
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-xs font-semibold text-white">{{ card.name }}</p>
                    <p class="truncate text-[10px] text-slate-400">
                      #{{ card.localId }} · {{ getSetLabel(card.id) }}
                    </p>
                  </div>
                </button>
              </div>
            </div>
          </div>

          <div
            class="flex items-center justify-between border-t border-slate-800 bg-[#0D111A] px-4 py-2 text-[10px] text-slate-500"
          >
            <span
              >Pulsa <strong class="text-slate-300">Ctrl + K</strong> o
              <strong class="text-slate-300">⌘K</strong> desde cualquier pantalla</span
            >
            <span>HoloVault Global Search</span>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
