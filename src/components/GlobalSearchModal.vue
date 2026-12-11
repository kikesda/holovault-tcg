<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { useVaultStore } from '@/stores/vault'
import { fetchAllSets, searchCardsByName } from '@/services/tcgdex'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['open', 'close'])

const router = useRouter()
const vault = useVaultStore()

const globalQuery = ref('')
const searchInputRef = ref(null)
const allSets = ref([])
const apiCardResults = ref([])
const searchingCards = ref(false)
let debounceTimer = null

const loadSetsCache = async () => {
  if (allSets.value.length > 0) return
  try {
    allSets.value = await fetchAllSets()
  } catch (err) {
    console.error('Error cargando sets para buscador:', err)
  }
}

watch(
  () => props.isOpen,
  async (open) => {
    if (open) {
      loadSetsCache()
      await nextTick()
      searchInputRef.value?.focus()
    } else {
      globalQuery.value = ''
      apiCardResults.value = []
    }
  },
)

const handleKeydown = (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    if (props.isOpen) {
      emit('close')
    } else {
      emit('open')
    }
  } else if (e.key === 'Escape' && props.isOpen) {
    emit('close')
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
})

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
      const data = await searchCardsByName(nameQuery)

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

      filtered.sort((a, b) => (b.image ? 1 : 0) - (a.image ? 1 : 0))
      apiCardResults.value = filtered
    } catch {
      apiCardResults.value = []
    } finally {
      searchingCards.value = false
    }
  }, 300)
})

const goToSet = (setId) => {
  emit('close')
  router.push('/set/' + setId)
}

const goToVault = () => {
  emit('close')
  router.push('/vault')
}

const goToAllSearchResults = () => {
  const q = globalQuery.value.trim()
  if (q.length < 2) return
  emit('close')
  router.push({ path: '/search', query: { q } })
}

const goToCardInSet = (card) => {
  const parts = String(card.id || '').split('-')
  const setId = parts.length > 1 ? parts.slice(0, -1).join('-') : ''
  const cardName = card.name
  emit('close')
  if (setId) {
    router.push({ path: '/set/' + setId, query: { search: cardName } })
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen"
      @click.self="$emit('close')"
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
            @keyup.enter="goToAllSearchResults"
            placeholder="Ej: Charizard, Charizard 006, Charizard ex, 151..."
            class="w-full bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none"
          />
          <button
            type="button"
            @click="$emit('close')"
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

            <div v-else class="space-y-2">
              <!-- Línea destacada justo antes del primer resultado individual -->
              <button
                type="button"
                @click="goToAllSearchResults"
                class="flex w-full items-center justify-between rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-left transition hover:border-amber-400 hover:bg-amber-500/20 cursor-pointer"
              >
                <span class="text-xs font-bold text-amber-300">
                  Ver todos los resultados ({{ apiCardResults.length }})
                </span>
                <span class="text-xs font-semibold text-amber-400">Ver galería →</span>
              </button>

              <div class="grid grid-cols-1 gap-1 sm:grid-cols-2">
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
        </div>

        <div
          class="flex items-center justify-between border-t border-slate-800 bg-[#0D111A] px-4 py-2 text-[10px] text-slate-500"
        >
          <span>
            Pulsa <strong class="text-slate-300">Ctrl + K</strong> o
            <strong class="text-slate-300">Enter</strong> para ver galería completa
          </span>
          <span>HoloVault Global Search</span>
        </div>
      </div>
    </div>
  </Teleport>
</template>
