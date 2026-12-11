<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useVaultStore } from '@/stores/vault'
import { fetchAllSets, searchCardsByName, getCardImageCandidates } from '@/services/tcgdex'
import CardDetailModal from '@/components/CardDetailModal.vue'

const route = useRoute()
const router = useRouter()
const vault = useVaultStore()

const loading = ref(true)
const error = ref(null)
const cards = ref([])
const allSets = ref([])
let isAlive = true

const priceCache = new Map()

const innerSearch = ref('')
const selectedSetFilter = ref('ALL')
const ownershipFilter = ref('ALL')
const sortBy = ref('number')
const sortOrder = ref('asc')
const visibleLimit = ref(30)

const selectedCardForModal = ref(null)

const queryText = computed(() => String(route.query.q || '').trim())

const setNamesMap = computed(() => {
  const map = new Map()
  allSets.value.forEach((s) => map.set(s.id.toLowerCase(), s.name))
  return map
})

const getSetId = (cardId) => {
  const parts = String(cardId || '').split('-')
  return parts.length > 1 ? parts.slice(0, -1).join('-') : ''
}

const getSetName = (cardId) => {
  const setId = getSetId(cardId)
  return setNamesMap.value.get(setId.toLowerCase()) || setId.toUpperCase()
}

const getCurrentCardImage = (card) => {
  if (!card?.imageCandidates || card.imageIndex >= card.imageCandidates.length) return null
  return card.imageCandidates[card.imageIndex]
}

const handleImageError = (card) => {
  card.imageIndex += 1
}

const extractRealMarketPrice = (detail) => {
  const cm = detail?.pricing?.cardmarket
  if (cm) {
    const val = cm.trend ?? cm.avg ?? cm['trend-holo'] ?? cm['avg-holo'] ?? cm.low
    if (typeof val === 'number' && val > 0) {
      return { price: Number(val.toFixed(2)), source: 'Cardmarket' }
    }
  }
  const tcg = detail?.pricing?.tcgplayer
  if (tcg) {
    const variant =
      tcg.normal ||
      tcg.holofoil ||
      tcg['reverse-holofoil'] ||
      tcg['1st-edition-holofoil'] ||
      tcg.unlimited
    const usd = variant?.marketPrice ?? variant?.midPrice ?? variant?.lowPrice
    if (typeof usd === 'number' && usd > 0) {
      return { price: Number((usd * 0.92).toFixed(2)), source: 'TCGplayer' }
    }
  }
  return { price: null, source: 'Sin cotizar' }
}

const fetchCardDetail = async (card) => {
  if (card.priceLoaded) return
  if (priceCache.has(card.id)) {
    Object.assign(card, priceCache.get(card.id))
    return
  }
  try {
    const res = await fetch('https://api.tcgdex.net/v2/en/cards/' + card.id)
    if (!res.ok) {
      card.priceLoaded = true
      return
    }
    const detail = await res.json()
    const market = extractRealMarketPrice(detail)
    const patch = {
      rarity: detail.rarity && detail.rarity !== 'None' ? detail.rarity : 'Edición Especial',
      price: market.price,
      priceSource: market.source,
      pricingRaw: detail.pricing || null,
      priceLoaded: true,
    }
    if (detail.image && card.imageCandidates.length === 0) {
      patch.imageCandidates = getCardImageCandidates(card.setId, card.localId, detail.image)
      patch.imageIndex = 0
    }
    priceCache.set(card.id, patch)
    Object.assign(card, patch)
  } catch {
    card.priceLoaded = true
  }
}

const hydrateVisibleCards = async (list) => {
  const pending = list.filter((c) => !c.priceLoaded)
  const batchSize = 6
  for (let i = 0; i < pending.length; i += batchSize) {
    if (!isAlive) return
    const batch = pending.slice(i, i + batchSize)
    await Promise.all(batch.map((c) => fetchCardDetail(c)))
  }
}

const runGlobalSearch = async () => {
  const raw = queryText.value
  if (!raw) {
    cards.value = []
    loading.value = false
    return
  }

  loading.value = true
  error.value = null
  innerSearch.value = ''
  selectedSetFilter.value = 'ALL'
  ownershipFilter.value = 'ALL'
  visibleLimit.value = 30

  try {
    if (allSets.value.length === 0) {
      allSets.value = await fetchAllSets()
    }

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

    cards.value = filtered.map((c) => {
      const setId = getSetId(c.id)
      return {
        id: c.id,
        localId: c.localId,
        name: c.name,
        imageCandidates: getCardImageCandidates(setId, c.localId, c.image),
        imageIndex: 0,
        setId,
        setName: getSetName(c.id),
        rarity: '...',
        price: null,
        priceSource: '',
        pricingRaw: null,
        priceLoaded: false,
      }
    })

    loading.value = false
    hydrateVisibleCards(displayedCards.value)
  } catch (err) {
    console.error(err)
    error.value = 'No se pudieron cargar los resultados de la búsqueda.'
    loading.value = false
  }
}

onMounted(() => {
  isAlive = true
  runGlobalSearch()
})

watch(() => route.query.q, runGlobalSearch)

onUnmounted(() => {
  isAlive = false
})

const availableSetsInResults = computed(() => {
  const map = new Map()
  cards.value.forEach((c) => {
    if (c.setId && !map.has(c.setId)) {
      map.set(c.setId, c.setName)
    }
  })
  return Array.from(map.entries()).map(([id, name]) => ({ id, name }))
})

const toggleSortOrder = () => {
  sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc'
}

const filteredCards = computed(() => {
  let list = [...cards.value]

  if (innerSearch.value.trim()) {
    const q = innerSearch.value.toLowerCase().trim()
    list = list.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        String(c.localId || '')
          .toLowerCase()
          .includes(q) ||
        c.setName.toLowerCase().includes(q),
    )
  }

  if (selectedSetFilter.value !== 'ALL') {
    list = list.filter((c) => c.setId === selectedSetFilter.value)
  }

  if (ownershipFilter.value === 'OWNED') {
    list = list.filter((c) => vault.getCardQuantity(c.id) > 0)
  } else if (ownershipFilter.value === 'MISSING') {
    list = list.filter((c) => vault.getCardQuantity(c.id) === 0)
  }

  const dir = sortOrder.value === 'asc' ? 1 : -1

  list.sort((a, b) => {
    if (sortBy.value === 'name') {
      return a.name.localeCompare(b.name) * dir
    }
    if (sortBy.value === 'price') {
      const pA = a.price ?? -1
      const pB = b.price ?? -1
      return (pA - pB) * dir
    }
    const numA = parseInt(String(a.localId || '').replace(/\D/g, ''), 10) || 0
    const numB = parseInt(String(b.localId || '').replace(/\D/g, ''), 10) || 0
    return (numA - numB) * dir
  })

  return list
})

const displayedCards = computed(() => filteredCards.value.slice(0, visibleLimit.value))

watch(displayedCards, (newSlice) => {
  hydrateVisibleCards(newSlice)
})

const openCardModal = (card) => {
  selectedCardForModal.value = {
    ...card,
    image: getCurrentCardImage(card),
  }
}
</script>

<template>
  <div class="space-y-4">
    <div class="space-y-4 rounded-2xl border border-slate-800/80 bg-[#131824] p-5">
      <div>
        <div class="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            @click="router.back()"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0D111A] px-2.5 py-1 text-xs font-semibold text-slate-200 shadow-sm hover:border-amber-500/60 hover:bg-amber-500/10 hover:text-amber-300 transition cursor-pointer"
          >
            <span class="text-amber-400">←</span>
            <span>Volver</span>
          </button>
          <span class="text-xs font-semibold uppercase tracking-wider text-amber-400/90">
            Catálogo Global Pokémon TCG · Precios Mercado ({{ vault.currency }})
          </span>
        </div>
        <h1 class="mt-0.5 text-2xl font-bold text-white">
          Resultados para <span class="text-amber-400">"{{ queryText }}"</span>
        </h1>
        <p class="mt-0.5 text-xs text-slate-400">
          Mostrando {{ displayedCards.length }} de {{ filteredCards.length }} cartas encontradas
        </p>
      </div>

      <div
        v-if="!loading && cards.length > 0"
        class="grid grid-cols-1 gap-2.5 border-t border-slate-800/80 pt-4 sm:grid-cols-12"
      >
        <div class="sm:col-span-4">
          <input
            v-model="innerSearch"
            type="text"
            placeholder="Filtrar carta por nombre o nº..."
            class="w-full rounded-xl border border-slate-800 bg-[#0D111A] px-3.5 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-amber-500/60 focus:outline-none"
          />
        </div>

        <div class="sm:col-span-3">
          <select
            v-model="selectedSetFilter"
            class="w-full rounded-xl border border-slate-800 bg-[#0D111A] px-3 py-2 text-xs text-slate-200 focus:border-amber-500/60 focus:outline-none cursor-pointer"
          >
            <option value="ALL">Todas las expansiones ({{ availableSetsInResults.length }})</option>
            <option v-for="s in availableSetsInResults" :key="s.id" :value="s.id">
              {{ s.name }}
            </option>
          </select>
        </div>

        <div class="sm:col-span-2">
          <select
            v-model="ownershipFilter"
            class="w-full rounded-xl border border-slate-800 bg-[#0D111A] px-3 py-2 text-xs text-slate-200 focus:border-amber-500/60 focus:outline-none cursor-pointer"
          >
            <option value="ALL">Mostrar: Todas ({{ cards.length }})</option>
            <option value="OWNED">En mi colección</option>
            <option value="MISSING">Me faltan</option>
          </select>
        </div>

        <div class="sm:col-span-3">
          <div
            class="flex items-stretch overflow-hidden rounded-xl border border-slate-800 bg-[#0D111A] focus-within:border-amber-500/60"
          >
            <select
              v-model="sortBy"
              class="w-full bg-transparent px-3 py-2 text-xs text-slate-200 focus:outline-none cursor-pointer"
            >
              <option value="number" class="bg-[#0D111A]">Orden: Nº de Carta</option>
              <option value="name" class="bg-[#0D111A]">Orden: Nombre</option>
              <option value="price" class="bg-[#0D111A]">Orden: Valor Mercado</option>
            </select>

            <button
              type="button"
              @click="toggleSortOrder"
              :title="sortOrder === 'asc' ? 'Ascendente' : 'Descendente'"
              class="flex shrink-0 items-center justify-center border-l border-slate-800 bg-slate-900/70 px-3 text-amber-400 hover:bg-slate-800 hover:text-amber-300 transition cursor-pointer"
            >
              <svg
                v-if="sortOrder === 'desc'"
                class="h-4 w-4"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fill-rule="evenodd"
                  d="M10 3a.75.75 0 01.75.75v10.638l3.96-4.158a.75.75 0 111.08 1.04l-5.25 5.5a.75.75 0 01-1.08 0l-5.25-5.5a.75.75 0 111.08-1.04l3.96 4.158V3.75A.75.75 0 0110 3z"
                  clip-rule="evenodd"
                />
              </svg>
              <svg v-else class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fill-rule="evenodd"
                  d="M10 17a.75.75 0 01-.75-.75V5.612L5.29 9.77a.75.75 0 01-1.08-1.04l5.25-5.5a.75.75 0 011.08 0l5.25 5.5a.75.75 0 11-1.08 1.04l-3.96-4.158V16.25A.75.75 0 0110 17z"
                  clip-rule="evenodd"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>

    <div v-if="loading" class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      <div
        v-for="n in 10"
        :key="n"
        class="aspect-[2.5/3.5] animate-pulse rounded-2xl border border-slate-800 bg-[#141923]"
      ></div>
    </div>

    <div
      v-else-if="error"
      class="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm text-red-300"
    >
      {{ error }}
    </div>
    <div
      v-else-if="filteredCards.length === 0"
      class="rounded-2xl border border-dashed border-slate-800 bg-[#121620] p-12 text-center"
    >
      <p class="text-base font-semibold text-slate-300">
        No se encontraron cartas con estos filtros
      </p>
    </div>

    <template v-else>
      <div class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        <div
          v-for="card in displayedCards"
          :key="card.id"
          class="group relative flex flex-col justify-between rounded-2xl border border-slate-800/80 bg-[#131823] p-3 transition hover:border-amber-500/50 hover:shadow-xl"
        >
          <div
            @click="openCardModal(card)"
            class="relative aspect-[2.5/3.5] w-full overflow-hidden rounded-xl bg-slate-900 cursor-pointer"
          >
            <img
              v-if="getCurrentCardImage(card)"
              :src="getCurrentCardImage(card)"
              :alt="card.name"
              loading="lazy"
              @error="handleImageError(card)"
              class="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            />
            <div
              v-else
              class="flex h-full w-full flex-col items-center justify-between border border-slate-700/60 bg-gradient-to-br from-[#192030] via-[#121722] to-[#1D1A2B] p-4 text-center"
            >
              <span
                class="self-end rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-400"
              >
                #{{ card.localId }}
              </span>
              <div class="space-y-1">
                <div
                  class="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-400 text-xs font-bold"
                >
                  TCG
                </div>
                <p class="text-xs font-bold text-slate-200">{{ card.name }}</p>
                <p class="text-[10px] text-slate-500">Imagen pendiente de escaneo</p>
              </div>
              <span class="text-[9px] uppercase tracking-widest text-amber-400/70">{{
                card.setName
              }}</span>
            </div>

            <span
              v-if="vault.getCardQuantity(card.id) > 0"
              class="absolute top-2 right-2 rounded-lg bg-amber-500 px-2 py-0.5 text-xs font-bold text-slate-950 shadow-md"
            >
              x{{ vault.getCardQuantity(card.id) }}
            </span>
          </div>

          <div class="mt-3 space-y-2">
            <div>
              <p class="truncate text-[10px] font-medium text-amber-400/90">{{ card.setName }}</p>
              <div class="flex items-start justify-between gap-1">
                <h3
                  @click="openCardModal(card)"
                  class="truncate text-xs font-semibold text-white hover:text-amber-300 cursor-pointer"
                  :title="card.name"
                >
                  #{{ card.localId }} {{ card.name }}
                </h3>

                <span
                  v-if="!card.priceLoaded"
                  class="shrink-0 text-[11px] text-slate-500 animate-pulse"
                >
                  ...
                </span>
                <span
                  v-else-if="card.price !== null"
                  class="shrink-0 text-xs font-bold text-emerald-400"
                >
                  {{ vault.formatPrice(card.price) }}
                </span>
                <span v-else class="shrink-0 text-[11px] text-slate-500"> N/D </span>
              </div>
            </div>

            <button
              type="button"
              @click="openCardModal(card)"
              class="w-full rounded-lg bg-amber-500/15 border border-amber-500/30 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500 hover:text-slate-950 transition cursor-pointer"
            >
              + Añadir / Cotizar
            </button>
          </div>
        </div>
      </div>

      <div v-if="displayedCards.length < filteredCards.length" class="flex justify-center pt-4">
        <button
          type="button"
          @click="visibleLimit += 30"
          class="rounded-xl border border-slate-700 bg-[#141923] px-6 py-2.5 text-xs font-semibold text-slate-200 hover:border-amber-500/50 hover:text-amber-300 transition cursor-pointer"
        >
          Mostrar más cartas ({{ displayedCards.length }} de {{ filteredCards.length }})
        </button>
      </div>
    </template>

    <CardDetailModal
      :card="selectedCardForModal"
      mode="browse"
      @close="selectedCardForModal = null"
    />
  </div>
</template>
