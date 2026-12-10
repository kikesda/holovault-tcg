<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  useVaultStore,
  LANGUAGES,
  RAW_CONDITIONS,
  GRADING_COMPANIES,
  GRADE_LEVELS,
} from '@/stores/vault'
import PriceChart from '@/components/PriceChart.vue'

const route = useRoute()
const router = useRouter()
const vault = useVaultStore()

const setData = ref(null)
const cards = ref([])
const loading = ref(true)
const cardSearch = ref(String(route.query.search || ''))

watch(
  () => route.query.search,
  (newSearch) => {
    cardSearch.value = String(newSearch || '')
  },
)

const ownedFilter = ref('ALL')
const sortBy = ref('number')
const sortOrder = ref('asc')
const visibleLimit = ref(30)
let isAlive = true

const priceCache = new Map()

const selectedCard = ref(null)
const selectedLang = ref('ES')
const conditionType = ref('raw')
const selectedRaw = ref('NM')
const selectedCompany = ref('PSA')
const selectedGrade = ref('10')
const editablePrice = ref(0)
const optionalPurchasePrice = ref('')
const showTrendChart = ref(false)

const calcBaseEur = (basePrice, langCode, mode, rawCode, comp, grade) => {
  return vault.calculateSuggestedPrice(basePrice, langCode, mode, rawCode, comp, grade)
}

const recalculatePrice = () => {
  if (!selectedCard.value) return
  const eur = calcBaseEur(
    selectedCard.value.price,
    selectedLang.value,
    conditionType.value,
    selectedRaw.value,
    selectedCompany.value,
    selectedGrade.value,
  )
  editablePrice.value = vault.convertAmount(eur)
}

watch(
  () => vault.currency,
  () => {
    recalculatePrice()
  },
)

const toggleSortOrder = () => {
  sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc'
}

const selectLang = (code) => {
  selectedLang.value = code
  recalculatePrice()
}

const selectMode = (mode) => {
  conditionType.value = mode
  recalculatePrice()
}

const selectRaw = (code) => {
  selectedRaw.value = code
  recalculatePrice()
}

const selectCompany = (comp) => {
  selectedCompany.value = comp
  recalculatePrice()
}

const selectGrade = (grade) => {
  selectedGrade.value = grade
  recalculatePrice()
}

const openCardModal = (card) => {
  selectedCard.value = { ...card }
  conditionType.value = 'raw'
  selectedRaw.value = 'NM'
  optionalPurchasePrice.value = ''
  showTrendChart.value = false
  recalculatePrice()

  if (!card.priceLoaded) {
    fetchCardDetail(card).then(() => {
      if (selectedCard.value && selectedCard.value.id === card.id) {
        selectedCard.value = { ...card }
        recalculatePrice()
      }
    })
  }
}

const closeModal = () => {
  selectedCard.value = null
}

const currentModalVaultKey = computed(() => {
  if (!selectedCard.value) return ''
  return vault.buildVaultKey(selectedCard.value.id, {
    langCode: selectedLang.value,
    conditionType: conditionType.value,
    rawCondition: selectedRaw.value,
    gradingCompany: selectedCompany.value,
    grade: selectedGrade.value,
  })
})

const isCurrentInWishlist = computed(() => vault.isInWishlist(currentModalVaultKey.value))

const toggleCurrentWishlist = () => {
  if (!selectedCard.value) return
  vault.toggleWishlist(selectedCard.value, {
    langCode: selectedLang.value,
    conditionType: conditionType.value,
    rawCondition: selectedRaw.value,
    gradingCompany: selectedCompany.value,
    grade: selectedGrade.value,
    customPrice: vault.toBaseEur(editablePrice.value),
  })
}

const confirmAddToVault = () => {
  if (!selectedCard.value) return
  const hasPaid =
    optionalPurchasePrice.value !== '' &&
    optionalPurchasePrice.value !== null &&
    !isNaN(Number(optionalPurchasePrice.value))

  vault.addCard(
    { ...selectedCard.value },
    {
      langCode: selectedLang.value,
      conditionType: conditionType.value,
      rawCondition: selectedRaw.value,
      gradingCompany: selectedCompany.value,
      grade: selectedGrade.value,
      customPrice: vault.toBaseEur(editablePrice.value),
      purchasePrice: hasPaid ? vault.toBaseEur(optionalPurchasePrice.value) : null,
    },
  )
  closeModal()
}

const selectedLangFlag = computed(() => {
  return LANGUAGES.find((l) => l.code === selectedLang.value)?.flag || ''
})

const selectedConditionLabel = computed(() => {
  return conditionType.value === 'graded'
    ? selectedCompany.value + ' ' + selectedGrade.value
    : selectedRaw.value
})

const gradeReferenceTable = computed(() => {
  if (!selectedCard.value) return []
  const base = Number(selectedCard.value.price) || 0
  return [
    { label: 'Raw NM', price: calcBaseEur(base, selectedLang.value, 'raw', 'NM', 'PSA', '10') },
    { label: 'PSA 8', price: calcBaseEur(base, selectedLang.value, 'graded', 'NM', 'PSA', '8') },
    { label: 'PSA 9', price: calcBaseEur(base, selectedLang.value, 'graded', 'NM', 'PSA', '9') },
    { label: 'PSA 10', price: calcBaseEur(base, selectedLang.value, 'graded', 'NM', 'PSA', '10') },
  ]
})

const cardTrendPoints = computed(() => {
  if (!selectedCard.value) return []
  const cm = selectedCard.value.pricingRaw?.cardmarket
  const base = Number(selectedCard.value.price) || 0
  if (!cm || base <= 0) return []

  const ratio =
    calcBaseEur(
      base,
      selectedLang.value,
      conditionType.value,
      selectedRaw.value,
      selectedCompany.value,
      selectedGrade.value,
    ) / base

  const rawPts = [
    { label: 'Media 30d', val: cm.avg30 ?? cm['avg30-holo'] },
    { label: 'Media 7d', val: cm.avg7 ?? cm['avg7-holo'] },
    { label: 'Ayer (1d)', val: cm.avg1 ?? cm['avg1-holo'] },
    { label: 'Tendencia hoy', val: cm.trend ?? cm['trend-holo'] ?? base },
  ]

  return rawPts
    .filter((p) => typeof p.val === 'number' && p.val > 0)
    .map((p) => ({
      label: p.label,
      value: Number((p.val * ratio).toFixed(2)),
    }))
})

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
      image: card.image || (detail.image ? detail.image + '/high.webp' : null),
      priceLoaded: true,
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

const loadSet = async (setId) => {
  if (!setId) return
  loading.value = true
  visibleLimit.value = 30
  setData.value = null
  cards.value = []

  try {
    const res = await fetch('https://api.tcgdex.net/v2/en/sets/' + setId)
    const data = await res.json()
    if (!isAlive) return
    setData.value = data

    cards.value = (data.cards || []).map((c) => ({
      id: c.id,
      localId: c.localId,
      name: c.name,
      image: c.image ? c.image + '/high.webp' : null,
      fallbackTried: false,
      setId: data.id,
      setName: data.name,
      rarity: '...',
      price: null,
      priceSource: '',
      pricingRaw: null,
      priceLoaded: false,
    }))

    loading.value = false
    hydrateVisibleCards(displayedCards.value)
  } catch (err) {
    console.error('Error cargando cartas del set:', err)
    loading.value = false
  }
}

onMounted(() => {
  isAlive = true
  loadSet(route.params.id)
})

watch(
  () => route.params.id,
  (newId, oldId) => {
    if (newId && newId !== oldId) {
      loadSet(newId)
    }
  },
)

onUnmounted(() => {
  isAlive = false
})

const handleImageError = (card) => {
  if (!card.fallbackTried && card.image && card.image.includes('/high.webp')) {
    card.fallbackTried = true
    card.image = card.image.replace('/high.webp', '/low.png')
  } else {
    card.image = null
  }
}

const filteredCards = computed(() => {
  let list = [...cards.value]

  if (cardSearch.value.trim()) {
    const q = cardSearch.value.toLowerCase()
    list = list.filter((c) => c.name.toLowerCase().includes(q) || String(c.localId).includes(q))
  }

  if (ownedFilter.value === 'OWNED') {
    list = list.filter((c) => vault.getCardQuantity(c.id) > 0)
  } else if (ownedFilter.value === 'MISSING') {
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
    const numA = parseInt(String(a.localId).replace(/\D/g, ''), 10) || 0
    const numB = parseInt(String(b.localId).replace(/\D/g, ''), 10) || 0
    return (numA - numB) * dir
  })

  return list
})

const displayedCards = computed(() => filteredCards.value.slice(0, visibleLimit.value))

watch(displayedCards, (newSlice) => {
  hydrateVisibleCards(newSlice)
})

const getEbaySoldUrl = (card) => {
  if (!card) return '#'
  const gradeTerm =
    conditionType.value === 'graded' ? selectedCompany.value + ' ' + selectedGrade.value : ''
  const langName = LANGUAGES.find((l) => l.code === selectedLang.value)?.name || ''
  const query = encodeURIComponent(
    ('Pokemon ' + card.name + ' ' + card.localId + ' ' + gradeTerm + ' ' + langName).trim(),
  )
  return 'https://www.ebay.es/sch/i.html?_nkw=' + query + '&LH_Sold=1&LH_Complete=1'
}

const getCardmarketUrl = (card) => {
  if (!card) return '#'
  const query = encodeURIComponent(card.name + ' ' + card.localId)
  return 'https://www.cardmarket.com/es/Pokemon/Products/Search?searchString=' + query
}
</script>
<template>
  <div class="space-y-6">
    <button
      type="button"
      @click="router.push('/')"
      class="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-[#131823] px-4 py-2 text-xs font-medium text-slate-300 hover:border-amber-500/50 hover:text-white transition cursor-pointer"
    >
      ← Volver a Expansiones
    </button>

    <div v-if="setData" class="space-y-4 rounded-2xl border border-slate-800/80 bg-[#131824] p-6">
      <div class="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div class="flex items-center gap-5">
          <img
            v-if="setData.logo"
            :src="setData.logo + '.png'"
            :alt="setData.name"
            class="h-16 max-w-[180px] object-contain"
          />
          <div>
            <span class="text-xs font-semibold uppercase tracking-wider text-amber-400">
              {{ setData.serie?.name || 'Pokémon TCG' }} · Precios Mercado ({{ vault.currency }})
            </span>
            <h1 class="text-2xl font-bold text-white">{{ setData.name }}</h1>
            <p class="text-xs text-slate-400 mt-0.5">
              {{ vault.getSetOwnedCount(setData.id) }} de {{ cards.length }} cartas en tu colección
            </p>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-2.5 border-t border-slate-800/80 pt-4 sm:grid-cols-12">
        <div class="sm:col-span-5">
          <input
            v-model="cardSearch"
            type="text"
            placeholder="Filtrar carta por nombre o nº..."
            class="w-full rounded-xl border border-slate-800 bg-[#0D111A] px-3.5 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-amber-500/60 focus:outline-none"
          />
        </div>

        <div class="sm:col-span-3">
          <select
            v-model="ownedFilter"
            class="w-full rounded-xl border border-slate-800 bg-[#0D111A] px-3 py-2 text-xs text-slate-200 focus:border-amber-500/60 focus:outline-none cursor-pointer"
          >
            <option value="ALL">Mostrar: Todas ({{ cards.length }})</option>
            <option value="OWNED">
              En mi colección ({{ vault.getSetOwnedCount(setData.id) }})
            </option>
            <option value="MISSING">
              Me faltan ({{ cards.length - vault.getSetOwnedCount(setData.id) }})
            </option>
          </select>
        </div>

        <div class="sm:col-span-4">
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
              v-if="card.image"
              :src="card.image"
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

            <p class="truncate text-[10px] text-slate-400">{{ card.rarity }}</p>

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
    <Teleport to="body">
      <div
        v-if="selectedCard"
        @click.self="closeModal"
        class="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm overflow-y-auto"
      >
        <div
          class="my-auto w-full max-w-2xl rounded-2xl border border-slate-700 bg-[#131824] p-5 sm:p-6 shadow-2xl"
        >
          <div class="flex flex-col gap-5 sm:flex-row">
            <div class="mx-auto w-44 shrink-0 space-y-3">
              <img
                v-if="selectedCard.image"
                :src="selectedCard.image"
                :alt="selectedCard.name"
                class="w-full rounded-xl shadow-lg"
              />
              <div class="rounded-xl border border-slate-800 bg-[#0D111A] p-2.5 space-y-1.5">
                <p
                  class="text-[10px] font-bold uppercase tracking-wider text-slate-400 text-center"
                >
                  Guía Rápida ({{ selectedLang }})
                </p>
                <div
                  v-for="item in gradeReferenceTable"
                  :key="item.label"
                  class="flex items-center justify-between text-[11px] border-b border-slate-800/60 pb-1 last:border-0 last:pb-0"
                >
                  <span class="text-slate-400">{{ item.label }}</span>
                  <span class="font-bold text-slate-200">{{ vault.formatPrice(item.price) }}</span>
                </div>
              </div>
            </div>

            <div class="flex-1 space-y-4">
              <div class="flex items-start justify-between">
                <div>
                  <span class="text-xs font-semibold text-amber-400">{{
                    selectedCard.setName
                  }}</span>
                  <h2 class="text-lg font-bold text-white">
                    #{{ selectedCard.localId }} {{ selectedCard.name }}
                  </h2>
                  <p class="text-xs text-slate-400">{{ selectedCard.rarity }}</p>
                </div>
                <button
                  type="button"
                  @click="closeModal"
                  class="rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div class="space-y-1.5">
                <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Idioma físico
                </span>
                <div class="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    v-for="lang in LANGUAGES"
                    :key="lang.code"
                    @click="selectLang(lang.code)"
                    :class="[
                      'flex items-center justify-center gap-1 rounded-lg border py-1.5 text-xs font-semibold transition cursor-pointer',
                      selectedLang === lang.code
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-slate-800 bg-[#0D111A] text-slate-400 hover:text-slate-200',
                    ]"
                  >
                    <span>{{ lang.flag }}</span>
                    <span>{{ lang.code }}</span>
                  </button>
                </div>
              </div>

              <div class="space-y-2">
                <div
                  class="grid grid-cols-2 gap-1.5 rounded-xl bg-[#0D111A] p-1 border border-slate-800"
                >
                  <button
                    type="button"
                    @click="selectMode('raw')"
                    :class="[
                      'rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer',
                      conditionType === 'raw'
                        ? 'bg-slate-800 text-white shadow'
                        : 'text-slate-400 hover:text-slate-200',
                    ]"
                  >
                    Sin gradear (Raw)
                  </button>
                  <button
                    type="button"
                    @click="selectMode('graded')"
                    :class="[
                      'rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer',
                      conditionType === 'graded'
                        ? 'bg-amber-500 text-slate-950 font-bold shadow'
                        : 'text-slate-400 hover:text-slate-200',
                    ]"
                  >
                    Gradeada (PSA / CGC...)
                  </button>
                </div>

                <div v-if="conditionType === 'raw'" class="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    v-for="cond in RAW_CONDITIONS"
                    :key="cond.code"
                    @click="selectRaw(cond.code)"
                    :class="[
                      'rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition cursor-pointer',
                      selectedRaw === cond.code
                        ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-200 font-semibold'
                        : 'border-slate-800 bg-[#0D111A] text-slate-400 hover:text-slate-200',
                    ]"
                  >
                    {{ cond.label }}
                  </button>
                </div>

                <div v-else class="space-y-2 rounded-xl border border-slate-800 bg-[#0D111A] p-3">
                  <div class="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      v-for="comp in GRADING_COMPANIES"
                      :key="comp"
                      @click="selectCompany(comp)"
                      :class="[
                        'rounded-md px-2.5 py-1 text-xs font-bold transition cursor-pointer',
                        selectedCompany === comp
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700',
                      ]"
                    >
                      {{ comp }}
                    </button>
                  </div>
                  <div class="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      v-for="g in GRADE_LEVELS"
                      :key="g.grade"
                      @click="selectGrade(g.grade)"
                      :class="[
                        'rounded-lg border py-1.5 text-xs font-semibold transition cursor-pointer',
                        selectedGrade === g.grade
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200',
                      ]"
                    >
                      {{ g.label }}
                    </button>
                  </div>
                </div>
              </div>

              <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div
                  class="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0D111A] px-3 py-2"
                >
                  <div>
                    <p class="text-[11px] font-semibold text-slate-200">Valor mercado</p>
                    <p class="text-[10px] text-slate-500">Cotización actual</p>
                  </div>
                  <div
                    class="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1"
                  >
                    <span class="text-xs font-bold text-emerald-400">{{
                      vault.currencySymbol
                    }}</span>
                    <input
                      v-model="editablePrice"
                      type="number"
                      step="0.10"
                      min="0"
                      class="w-16 bg-transparent text-right text-xs font-bold text-emerald-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div
                  class="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0D111A] px-3 py-2"
                >
                  <div>
                    <p class="text-[11px] font-semibold text-amber-300">Precio pagado</p>
                    <p class="text-[10px] text-slate-500">Opcional (calcula ROI)</p>
                  </div>
                  <div
                    class="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1"
                  >
                    <span class="text-xs font-bold text-amber-400">{{ vault.currencySymbol }}</span>
                    <input
                      v-model="optionalPurchasePrice"
                      type="number"
                      step="0.10"
                      min="0"
                      placeholder="—"
                      class="w-16 bg-transparent text-right text-xs font-bold text-amber-300 placeholder-slate-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div v-if="cardTrendPoints.length > 0" class="space-y-2">
                <button
                  type="button"
                  @click="showTrendChart = !showTrendChart"
                  class="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-[#0D111A] px-3 py-1.5 text-[11px] font-semibold text-slate-300 hover:border-amber-500/40 transition cursor-pointer"
                >
                  <span>📈 Tendencia Cardmarket (30 días)</span>
                  <span class="text-amber-400">{{
                    showTrendChart ? 'Ocultar ▲' : 'Ver gráfica ▼'
                  }}</span>
                </button>

                <PriceChart
                  v-if="showTrendChart"
                  title="Histórico reciente"
                  :points="cardTrendPoints"
                  :ranges="[]"
                  :compact="true"
                />
              </div>

              <div class="grid grid-cols-2 gap-2">
                <a
                  :href="getEbaySoldUrl(selectedCard)"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="flex items-center justify-center rounded-xl border border-blue-500/30 bg-blue-500/10 py-2 text-xs font-semibold text-blue-300 hover:bg-blue-500/20 transition"
                >
                  eBay vendidas ({{ selectedConditionLabel }}) ↗
                </a>
                <a
                  :href="getCardmarketUrl(selectedCard)"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="flex items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition"
                >
                  Ver Cardmarket ↗
                </a>
              </div>

              <div class="flex items-center gap-2">
                <button
                  type="button"
                  @click="toggleCurrentWishlist"
                  :class="[
                    'flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition cursor-pointer shrink-0',
                    isCurrentInWishlist
                      ? 'border-rose-500/60 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                      : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-rose-500/40 hover:text-rose-300',
                  ]"
                >
                  <span>{{ isCurrentInWishlist ? '❤️ En Wishlist' : '🤍 Wishlist' }}</span>
                </button>

                <button
                  type="button"
                  @click="confirmAddToVault"
                  class="flex-1 rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition cursor-pointer"
                >
                  + Guardar ({{ selectedLangFlag }} {{ selectedLang }} ·
                  {{ selectedConditionLabel }} · {{ vault.currencySymbol
                  }}{{ Number(editablePrice).toFixed(2) }})
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
