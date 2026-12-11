<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useVaultStore } from '@/stores/vault'
import PriceChart from '@/components/PriceChart.vue'
import CardDetailModal from '@/components/CardDetailModal.vue'

const router = useRouter()
const vault = useVaultStore()

const activeTab = ref('collection') // 'collection' | 'wishlist'
const wishlistAcquireCard = ref(null)
const searchQuery = ref('')
const filterSet = ref('ALL')
const filterLang = ref('ALL')
const filterCondition = ref('ALL')
const sortBy = ref('value')
const sortOrder = ref('desc')

const handlePriceEdit = (vaultKey, inputValue) => {
  const eurValue = vault.toBaseEur(inputValue)
  vault.updateCardPrice(vaultKey, eurValue)
}

const handlePaidEdit = (vaultKey, inputValue) => {
  if (String(inputValue).trim() === '') {
    vault.updatePurchasePrice(vaultKey, null)
    return
  }
  const eurValue = vault.toBaseEur(inputValue)
  vault.updatePurchasePrice(vaultKey, eurValue)
}

const getCardProfit = (card) => {
  if (card.purchasePrice === null || card.purchasePrice === undefined) return null
  const diff = (Number(card.price) - Number(card.purchasePrice)) * card.quantity
  return Number(diff.toFixed(2))
}

const portfolioChartPoints = computed(() => {
  const history = vault.portfolioHistory.map((h) => ({
    label: h.date,
    value: h.value,
    invested: h.invested,
  }))

  if (history.length === 0 && vault.cards.length > 0) {
    return [
      {
        label: 'Hoy',
        value: vault.totalValue,
        invested: vault.totalInvested,
      },
    ]
  }
  return history
})

const getCardLocalId = (card) => {
  if (card.localId) return String(card.localId)
  if (card.id && String(card.id).includes('-')) {
    return String(card.id).split('-').pop()
  }
  return ''
}

const currentSourceList = computed(() =>
  activeTab.value === 'wishlist' ? vault.wishlist : vault.cards,
)

const availableSets = computed(() => {
  const map = new Map()
  currentSourceList.value.forEach((c) => {
    if (c.setId && !map.has(c.setId)) {
      map.set(c.setId, c.setName || c.setId)
    }
  })
  return Array.from(map.entries()).map(([id, name]) => ({ id, name }))
})

const availableLanguages = computed(() => {
  const map = new Map()
  currentSourceList.value.forEach((c) => {
    if (c.language && !map.has(c.language)) {
      map.set(c.language, {
        code: c.language,
        flag: c.languageFlag || '',
        name: c.languageName || c.language,
      })
    }
  })
  return Array.from(map.values())
})

const hasActiveFilters = computed(() => {
  return (
    searchQuery.value.trim() !== '' ||
    filterSet.value !== 'ALL' ||
    filterLang.value !== 'ALL' ||
    filterCondition.value !== 'ALL'
  )
})

const resetFilters = () => {
  searchQuery.value = ''
  filterSet.value = 'ALL'
  filterLang.value = 'ALL'
  filterCondition.value = 'ALL'
  sortBy.value = 'value'
  sortOrder.value = 'desc'
}

const toggleSortOrder = () => {
  sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc'
}

const sortDirectionLabel = computed(() => {
  if (sortBy.value === 'name' || sortBy.value === 'set') {
    return sortOrder.value === 'asc' ? 'A → Z (Ascendente)' : 'Z → A (Descendente)'
  }
  return sortOrder.value === 'desc' ? 'Mayor a menor (Descendente)' : 'Menor a mayor (Ascendente)'
})

const filteredAndSortedCards = computed(() => {
  let list = [...currentSourceList.value]

  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase().trim()
    list = list.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        getCardLocalId(c).toLowerCase().includes(q) ||
        String(c.setName || '')
          .toLowerCase()
          .includes(q),
    )
  }

  if (filterSet.value !== 'ALL') {
    list = list.filter((c) => c.setId === filterSet.value)
  }

  if (filterLang.value !== 'ALL') {
    list = list.filter((c) => c.language === filterLang.value)
  }

  if (filterCondition.value !== 'ALL') {
    list = list.filter((c) => (c.conditionType || 'raw') === filterCondition.value)
  }

  const dir = sortOrder.value === 'asc' ? 1 : -1

  list.sort((a, b) => {
    const qtyA = a.quantity || 1
    const qtyB = b.quantity || 1
    if (sortBy.value === 'value') {
      const valA = (Number(a.price) || 0) * qtyA
      const valB = (Number(b.price) || 0) * qtyB
      return (valA - valB) * dir
    }
    if (sortBy.value === 'name') {
      return a.name.localeCompare(b.name) * dir
    }
    if (sortBy.value === 'set') {
      const cmp = (a.setName || '').localeCompare(b.setName || '')
      if (cmp !== 0) return cmp * dir
      const numA = parseInt(getCardLocalId(a).replace(/\D/g, ''), 10) || 0
      const numB = parseInt(getCardLocalId(b).replace(/\D/g, ''), 10) || 0
      return numA - numB
    }
    if (sortBy.value === 'number') {
      const rawA = getCardLocalId(a)
      const rawB = getCardLocalId(b)
      const numA = parseInt(rawA.replace(/\D/g, ''), 10)
      const numB = parseInt(rawB.replace(/\D/g, ''), 10)
      if (!isNaN(numA) && !isNaN(numB) && numA !== numB) {
        return (numA - numB) * dir
      }
      return rawA.localeCompare(rawB) * dir
    }
    if (sortBy.value === 'quantity') {
      return (qtyA - qtyB) * dir
    }
    return 0
  })

  return list
})

const filteredTotalValue = computed(() =>
  filteredAndSortedCards.value.reduce(
    (acc, item) => acc + (Number(item.price) || 0) * (item.quantity || 1),
    0,
  ),
)

const switchTab = (tab) => {
  activeTab.value = tab
  resetFilters()
}
</script>
<template>
  <div class="space-y-4">
    <div
      class="grid grid-cols-1 gap-4 rounded-2xl border border-slate-800/80 bg-gradient-to-r from-[#131824] via-[#171E2E] to-[#121622] p-4 sm:px-5 lg:grid-cols-12 lg:items-center"
    >
      <div class="space-y-3 lg:col-span-7">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div
            class="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0D111A] p-1"
          >
            <button
              type="button"
              @click="switchTab('collection')"
              :class="[
                'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer',
                activeTab === 'collection'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-white',
              ]"
            >
              <span>📦 Mi Colección</span>
              <span
                :class="[
                  'rounded-md px-1.5 py-0.2 text-[10px]',
                  activeTab === 'collection'
                    ? 'bg-slate-950/20 text-slate-950'
                    : 'bg-slate-800 text-slate-300',
                ]"
              >
                {{ vault.totalCards }}
              </span>
            </button>

            <button
              type="button"
              @click="switchTab('wishlist')"
              :class="[
                'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer',
                activeTab === 'wishlist'
                  ? 'bg-rose-500 text-white shadow'
                  : 'text-slate-400 hover:text-white',
              ]"
            >
              <span>❤️ Wishlist</span>
              <span
                :class="[
                  'rounded-md px-1.5 py-0.2 text-[10px]',
                  activeTab === 'wishlist'
                    ? 'bg-black/25 text-white'
                    : 'bg-slate-800 text-slate-300',
                ]"
              >
                {{ vault.wishlistCount }}
              </span>
            </button>
          </div>

          <button
            type="button"
            @click="router.push('/')"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0D111A] px-3 py-1.5 text-[11px] font-medium text-slate-300 hover:border-amber-500/50 hover:text-white transition cursor-pointer"
          >
            ← Explorar expansiones
          </button>
        </div>

        <div
          v-if="activeTab === 'collection'"
          class="grid grid-cols-2 gap-3 border-t border-slate-800/80 pt-2.5 sm:grid-cols-4"
        >
          <div>
            <p class="text-[10px] uppercase tracking-wider text-slate-400">Valor Mercado</p>
            <p class="text-base sm:text-lg font-bold text-emerald-400">
              {{ vault.formatPrice(vault.totalValue) }}
            </p>
          </div>
          <div>
            <p class="text-[10px] uppercase tracking-wider text-slate-400">Invertido</p>
            <p class="text-base sm:text-lg font-bold text-amber-300">
              {{ vault.formatPrice(vault.totalInvested) }}
            </p>
          </div>
          <div>
            <p class="text-[10px] uppercase tracking-wider text-slate-400">Beneficio / ROI</p>
            <p
              :class="[
                'text-base sm:text-lg font-bold',
                vault.totalProfit >= 0 ? 'text-emerald-400' : 'text-rose-400',
              ]"
            >
              {{ vault.totalProfit >= 0 ? '+' : '' }}{{ vault.formatPrice(vault.totalProfit) }}
              <span class="text-[11px] font-semibold">
                ({{ vault.profitPercentage >= 0 ? '+' : '' }}{{ vault.profitPercentage }}%)
              </span>
            </p>
          </div>
          <div>
            <p class="text-[10px] uppercase tracking-wider text-slate-400">Cartas</p>
            <p class="text-base sm:text-lg font-bold text-white">{{ vault.totalCards }}</p>
          </div>
        </div>

        <div
          v-else
          class="grid grid-cols-2 gap-3 border-t border-slate-800/80 pt-2.5 sm:grid-cols-3"
        >
          <div>
            <p class="text-[10px] uppercase tracking-wider text-slate-400">Coste Estimado Total</p>
            <p class="text-base sm:text-lg font-bold text-rose-400">
              {{ vault.formatPrice(vault.wishlistTotalValue) }}
            </p>
          </div>
          <div>
            <p class="text-[10px] uppercase tracking-wider text-slate-400">Cartas Buscadas</p>
            <p class="text-base sm:text-lg font-bold text-white">{{ vault.wishlistCount }}</p>
          </div>
          <div class="col-span-2 sm:col-span-1 flex items-center">
            <p class="text-[11px] text-slate-400">
              Cuando consigas una, márcala como comprada para sumarla a tu cartera.
            </p>
          </div>
        </div>
      </div>

      <div v-if="vault.cards.length > 0" class="lg:col-span-5">
        <PriceChart
          title="Evolución Portafolio"
          :points="portfolioChartPoints"
          :ranges="['7D', '1M', '6M', '1A', 'Todo']"
          default-range="Todo"
          :compact="true"
        />
      </div>
    </div>

    <div
      v-if="currentSourceList.length === 0"
      class="rounded-2xl border border-dashed border-slate-800 bg-[#121620] p-12 text-center"
    >
      <p class="text-base font-semibold text-slate-300">
        {{
          activeTab === 'collection'
            ? 'Tu colección está vacía todavía'
            : 'Tu lista de deseados está vacía'
        }}
      </p>
      <p class="mt-1 text-sm text-slate-500">
        {{
          activeTab === 'collection'
            ? 'Entra en cualquier expansión para añadir tus cartas indicando su idioma y estado o gradeo.'
            : 'Abre cualquier carta en una expansión y pulsa "🤍 Wishlist" para seguir las que quieres conseguir.'
        }}
      </p>
      <button
        type="button"
        @click="router.push('/')"
        class="mt-5 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition cursor-pointer"
      >
        Explorar Expansiones
      </button>
    </div>

    <template v-else>
      <div class="rounded-2xl border border-slate-800/80 bg-[#131823] p-3.5 space-y-2.5">
        <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-12">
          <div class="lg:col-span-2">
            <input
              v-model="searchQuery"
              type="text"
              placeholder="Buscar carta o nº..."
              class="w-full rounded-xl border border-slate-800 bg-[#0D111A] px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-amber-500/60 focus:outline-none"
            />
          </div>

          <div class="lg:col-span-3">
            <select
              v-model="filterSet"
              class="w-full rounded-xl border border-slate-800 bg-[#0D111A] px-3 py-1.5 text-xs text-slate-200 focus:border-amber-500/60 focus:outline-none cursor-pointer"
            >
              <option value="ALL">Todas las colecciones ({{ availableSets.length }})</option>
              <option v-for="s in availableSets" :key="s.id" :value="s.id">
                {{ s.name }}
              </option>
            </select>
          </div>

          <div class="lg:col-span-2">
            <select
              v-model="filterLang"
              class="w-full rounded-xl border border-slate-800 bg-[#0D111A] px-3 py-1.5 text-xs text-slate-200 focus:border-amber-500/60 focus:outline-none cursor-pointer"
            >
              <option value="ALL">Todos los idiomas</option>
              <option v-for="l in availableLanguages" :key="l.code" :value="l.code">
                {{ l.flag }} {{ l.name }}
              </option>
            </select>
          </div>

          <div class="lg:col-span-2">
            <select
              v-model="filterCondition"
              class="w-full rounded-xl border border-slate-800 bg-[#0D111A] px-3 py-1.5 text-xs text-slate-200 focus:border-amber-500/60 focus:outline-none cursor-pointer"
            >
              <option value="ALL">Estado: Todos</option>
              <option value="raw">Sin gradear (Raw)</option>
              <option value="graded">Gradeadas (PSA/CGC...)</option>
            </select>
          </div>

          <div class="lg:col-span-3">
            <div
              class="flex items-stretch overflow-hidden rounded-xl border border-slate-800 bg-[#0D111A] focus-within:border-amber-500/60"
            >
              <select
                v-model="sortBy"
                class="w-full bg-transparent px-3 py-1.5 text-xs text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="value" class="bg-[#0D111A]">Orden: Valor</option>
                <option value="name" class="bg-[#0D111A]">Orden: Nombre</option>
                <option value="number" class="bg-[#0D111A]">Orden: Nº Carta</option>
                <option value="set" class="bg-[#0D111A]">Orden: Colección</option>
                <option v-if="activeTab === 'collection'" value="quantity" class="bg-[#0D111A]">
                  Orden: Cantidad
                </option>
              </select>

              <button
                type="button"
                @click="toggleSortOrder"
                :title="sortDirectionLabel"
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

        <div
          class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-2 text-[11px] text-slate-400"
        >
          <span>
            Mostrando
            <strong class="text-white">{{ filteredAndSortedCards.length }}</strong> entradas
            <span class="text-slate-600 mx-1.5">·</span>
            <span class="text-slate-300">{{ sortDirectionLabel }}</span>
            <template v-if="hasActiveFilters">
              <span class="text-slate-600 mx-1.5">·</span>
              Subtotal:
              <strong class="text-emerald-400">{{ vault.formatPrice(filteredTotalValue) }}</strong>
            </template>
          </span>

          <button
            v-if="hasActiveFilters"
            type="button"
            @click="resetFilters"
            class="text-amber-400 hover:text-amber-300 font-semibold transition cursor-pointer"
          >
            ✕ Limpiar filtros
          </button>
        </div>
      </div>

      <div
        v-if="filteredAndSortedCards.length === 0"
        class="rounded-2xl border border-dashed border-slate-800 bg-[#121620] p-10 text-center"
      >
        <p class="text-sm font-semibold text-slate-300">
          No hay cartas que coincidan con esos filtros
        </p>
        <button
          type="button"
          @click="resetFilters"
          class="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500 hover:text-slate-950 transition cursor-pointer"
        >
          Ver toda la lista
        </button>
      </div>

      <div v-else class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        <div
          v-for="card in filteredAndSortedCards"
          :key="card.vaultKey || card.id"
          class="group relative flex flex-col justify-between rounded-2xl border border-slate-800/80 bg-[#131823] p-3 transition hover:border-amber-500/50"
        >
          <div class="relative aspect-[2.5/3.5] w-full overflow-hidden rounded-xl bg-slate-900">
            <img
              v-if="card.image"
              :src="card.image"
              :alt="card.name"
              class="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            />

            <div class="absolute top-2 left-2 flex flex-col gap-1">
              <span
                v-if="card.language"
                class="rounded-md border border-slate-700 bg-slate-950/90 px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm"
              >
                {{ card.languageFlag }} {{ card.language }}
              </span>
              <span
                v-if="card.conditionTag"
                :class="[
                  'rounded-md px-1.5 py-0.5 text-[10px] font-extrabold shadow-sm',
                  card.conditionType === 'graded'
                    ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950'
                    : 'border border-emerald-500/40 bg-slate-950/90 text-emerald-300',
                ]"
              >
                {{ card.conditionTag }}
              </span>
            </div>

            <span
              v-if="activeTab === 'collection'"
              class="absolute top-2 right-2 rounded-lg bg-amber-500 px-2 py-0.5 text-xs font-bold text-slate-950 shadow"
            >
              x{{ card.quantity }}
            </span>
            <span
              v-else
              class="absolute top-2 right-2 rounded-lg bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white shadow"
            >
              ❤️ Buscada
            </span>

            <span
              v-if="
                activeTab === 'collection' &&
                getCardProfit(card) !== null &&
                getCardProfit(card) !== 0
              "
              :class="[
                'absolute bottom-2 right-2 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold shadow',
                getCardProfit(card) > 0
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-rose-500 text-white',
              ]"
            >
              {{ getCardProfit(card) > 0 ? '+' : '' }}{{ vault.formatPrice(getCardProfit(card)) }}
            </span>
          </div>

          <div class="mt-3 space-y-2">
            <div>
              <p class="truncate text-[10px] font-medium text-amber-400/90">
                {{ card.setName }}
                <span v-if="getCardLocalId(card)" class="text-slate-400"
                  >#{{ getCardLocalId(card) }}</span
                >
              </p>
              <div class="flex items-center justify-between gap-1">
                <h3 class="truncate text-xs font-semibold text-white">{{ card.name }}</h3>
                <span class="shrink-0 text-xs font-bold text-emerald-400">
                  {{ vault.formatPrice(card.price * (card.quantity || 1)) }}
                </span>
              </div>
            </div>

            <template v-if="activeTab === 'collection'">
              <div
                class="flex items-center justify-between rounded-lg bg-[#0D111A] px-2 py-1 text-[11px] text-slate-400"
              >
                <span>Mercado ({{ vault.currencySymbol }}):</span>
                <input
                  type="number"
                  step="0.10"
                  min="0"
                  :value="vault.convertAmount(card.price)"
                  @blur="handlePriceEdit(card.vaultKey || card.id, $event.target.value)"
                  @keyup.enter="$event.target.blur()"
                  class="w-16 bg-transparent text-right font-semibold text-emerald-300 focus:text-amber-300 focus:outline-none"
                />
              </div>

              <div
                class="flex items-center justify-between rounded-lg bg-[#0D111A] px-2 py-1 text-[11px] text-slate-400"
              >
                <span>Pagado ({{ vault.currencySymbol }}):</span>
                <input
                  type="number"
                  step="0.10"
                  min="0"
                  placeholder="Opcional"
                  :value="
                    card.purchasePrice !== null && card.purchasePrice !== undefined
                      ? vault.convertAmount(card.purchasePrice)
                      : ''
                  "
                  @blur="handlePaidEdit(card.vaultKey || card.id, $event.target.value)"
                  @keyup.enter="$event.target.blur()"
                  class="w-16 bg-transparent text-right font-semibold text-amber-300 placeholder-slate-600 focus:outline-none"
                />
              </div>

              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  @click="vault.removeCard(card.vaultKey || card.id)"
                  class="flex-1 rounded-lg border border-slate-700 bg-slate-800 py-1.5 text-xs font-semibold text-slate-300 hover:border-red-500/50 hover:bg-red-500/20 hover:text-red-300 transition cursor-pointer"
                >
                  − Quitar
                </button>
                <button
                  type="button"
                  @click="
                    vault.addCard(card, {
                      langCode: card.language || 'ES',
                      conditionType: card.conditionType || 'raw',
                      rawCondition: card.rawCondition || 'NM',
                      gradingCompany: card.gradingCompany || 'PSA',
                      grade: card.grade || '10',
                      customPrice: card.price,
                    })
                  "
                  class="flex-1 rounded-lg border border-amber-500/30 bg-amber-500/15 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500 hover:text-slate-950 transition cursor-pointer"
                >
                  + Otra
                </button>
              </div>
            </template>

            <template v-else>
              <div class="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  @click="vault.removeFromWishlist(card.vaultKey)"
                  class="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:border-red-500/50 hover:bg-red-500/20 hover:text-red-300 transition cursor-pointer"
                  title="Eliminar de wishlist"
                >
                  ✕
                </button>
                <button
                  type="button"
                  @click="wishlistAcquireCard = card"
                  class="flex-1 rounded-lg bg-emerald-500/20 border border-emerald-500/40 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500 hover:text-slate-950 transition cursor-pointer"
                >
                  ✓ Ya la tengo
                </button>
              </div>
            </template>
          </div>
        </div>
      </div>
    </template>

    <CardDetailModal
      :card="wishlistAcquireCard"
      mode="acquire"
      @close="wishlistAcquireCard = null"
    />
  </div>
</template>
