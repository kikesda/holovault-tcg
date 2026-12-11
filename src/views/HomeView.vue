<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useVaultStore } from '@/stores/vault'
import { fetchAllSets, getSetLogoCandidates } from '@/services/tcgdex'

const router = useRouter()
const vault = useVaultStore()

const sets = ref([])
const loading = ref(true)
const error = ref(null)
const selectedSeries = ref('All')
const setSearch = ref('')

const SERIES_ORDER = [
  'All',
  'Mega Evolution',
  'Scarlet & Violet',
  'Sword & Shield',
  'Sun & Moon',
  'XY',
  'Black & White',
  'HGSS / Platinum / DP',
  'Clásicas / Vintage',
  'Trainer Kits & Promos',
]

const resolveSeriesFromSetId = (rawId, rawName = '') => {
  const id = String(rawId || '').toLowerCase()
  const name = String(rawName || '').toLowerCase()

  if (
    name.includes('trainer kit') ||
    name.includes('mcdonald') ||
    name.includes('my first battle') ||
    name.includes('jumbo') ||
    name.includes('sample') ||
    name.includes('creator pack') ||
    name.includes('promotional') ||
    name.includes('misc')
  ) {
    return 'Trainer Kits & Promos'
  }

  if (/^me\d|^mep$/.test(id)) return 'Mega Evolution'
  if (/^sv\d|^svpt|^svp$|^sve$/.test(id)) return 'Scarlet & Violet'
  if (/^swsh\d|^swshp|^cel25/.test(id)) return 'Sword & Shield'
  if (/^sm\d|^smp$|^det1$|^sma$/.test(id)) return 'Sun & Moon'
  if (/^xy\d|^xyp$|^g1|^dc1$/.test(id)) return 'XY'
  if (/^bw\d|^bwp$|^dv1$|^rc$/.test(id)) return 'Black & White'
  if (/^(hgss|col|pl|dp)\d|^(hgssp|dpp)$/.test(id)) return 'HGSS / Platinum / DP'
  if (/^(ex|np|pop|ecard|neo|gym|base|si|lc|tr)\d?|^(basep|bp|bog)$/.test(id)) {
    return 'Clásicas / Vintage'
  }
  return 'Trainer Kits & Promos'
}

onMounted(async () => {
  try {
    const data = await fetchAllSets()

    sets.value = data.map((set) => {
      const logoCandidates = getSetLogoCandidates(set.id, set.logo)
      return {
        id: set.id,
        name: set.name,
        series: set.serie?.name || resolveSeriesFromSetId(set.id, set.name),
        total: set.cardCount?.total || 0,
        logoCandidates,
        logoIndex: 0,
        symbol: set.symbol ? `${set.symbol}.png` : null,
      }
    })
  } catch (err) {
    error.value = 'No se pudieron cargar las expansiones. Revisa tu conexión.'
    console.error(err)
  } finally {
    loading.value = false
  }
})

const getCurrentLogo = (set) => {
  return set.logoCandidates[set.logoIndex] || null
}

const handleLogoError = (set) => {
  set.logoIndex += 1
}

const seriesWithCounts = computed(() => {
  const counts = new Map()
  sets.value.forEach((s) => {
    counts.set(s.series, (counts.get(s.series) || 0) + 1)
  })

  return SERIES_ORDER.filter((name) => name === 'All' || (counts.get(name) || 0) > 0).map(
    (name) => ({
      name,
      label: name === 'All' ? 'Todas las expansiones' : name,
      count: name === 'All' ? sets.value.length : counts.get(name) || 0,
    }),
  )
})

const filteredSets = computed(() => {
  let list = sets.value

  if (selectedSeries.value !== 'All') {
    list = list.filter((set) => set.series === selectedSeries.value)
  }

  if (setSearch.value.trim()) {
    const q = setSearch.value.toLowerCase().trim()
    list = list.filter(
      (set) => set.name.toLowerCase().includes(q) || set.id.toLowerCase().includes(q),
    )
  }

  return list
})

const getProgressPercent = (set) => {
  if (!set.total) return 0
  const owned = vault.getSetOwnedCount(set.id)
  return Math.min(100, Math.round((owned / set.total) * 100))
}

const openSet = (setId) => {
  router.push(`/set/${setId}`)
}
</script>

<template>
  <div class="space-y-6">
    <section
      class="rounded-2xl border border-amber-500/20 bg-gradient-to-r from-[#131824]/90 via-[#161C2B]/90 to-[#121622]/90 p-5 sm:p-6 shadow-lg backdrop-blur-sm"
    >
      <div class="flex flex-col justify-between gap-6 md:flex-row md:items-center">
        <div>
          <div
            class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400"
          >
            <span class="h-2 w-2 rounded-full bg-amber-400 animate-pulse"></span>
            Pokémon TCG Hub
          </div>
          <h1 class="mt-1 text-2xl font-bold text-white sm:text-3xl">
            Explora Colecciones y Expansiones
          </h1>
          <p class="mt-1 text-sm text-slate-400">Precios reales de eBay y Cardmarket.</p>
        </div>

        <div
          class="grid grid-cols-3 gap-4 sm:gap-8 border-t border-slate-800 pt-4 md:border-t-0 md:pt-0"
        >
          <div>
            <p class="text-xs text-slate-400">Valor Estimado</p>
            <p class="mt-1 text-xl font-bold text-emerald-400">
              {{ vault.formatPrice(vault.totalValue) }}
            </p>
          </div>
          <div>
            <p class="text-xs text-slate-400">Cartas Guardadas</p>
            <p class="mt-1 text-xl font-bold text-white">{{ vault.totalCards }}</p>
          </div>
          <div>
            <p class="text-xs text-slate-400">Expansiones</p>
            <p class="mt-1 text-xl font-bold text-amber-400">{{ sets.length }}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="space-y-3">
      <div class="flex flex-wrap items-center gap-3">
        <h2 class="text-lg font-semibold text-white">Expansiones Oficiales</h2>
        <span class="text-xs text-slate-400">
          Mostrando {{ filteredSets.length }} expansiones
        </span>
        <input
          v-model="setSearch"
          type="text"
          placeholder="Filtrar expansión por nombre o ID (ej: 151, sv04)..."
          class="w-full sm:w-72 rounded-xl border border-slate-800 bg-[#131823] px-3.5 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-amber-500/60 focus:outline-none"
        />
      </div>

      <div class="flex flex-wrap gap-2">
        <button
          v-for="item in seriesWithCounts"
          :key="item.name"
          type="button"
          @click="selectedSeries = item.name"
          :class="[
            'inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition cursor-pointer',
            selectedSeries === item.name
              ? 'bg-amber-500 text-slate-950 font-semibold shadow-md shadow-amber-500/20'
              : 'border border-slate-800 bg-[#141923] text-slate-300 hover:border-amber-500/40 hover:text-white',
          ]"
        >
          <span>{{ item.label }}</span>
          <span
            :class="[
              'rounded-md px-1.5 py-0.2 text-[10px] font-bold',
              selectedSeries === item.name
                ? 'bg-slate-950/20 text-slate-950'
                : 'bg-slate-800 text-slate-400',
            ]"
          >
            {{ item.count }}
          </span>
        </button>
      </div>
    </section>

    <div v-if="loading" class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div
        v-for="n in 8"
        :key="n"
        class="h-52 animate-pulse rounded-2xl border border-slate-800/60 bg-[#141923] p-5"
      ></div>
    </div>

    <div
      v-else-if="error"
      class="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm text-red-300"
    >
      {{ error }}
    </div>

    <section v-else class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <article
        v-for="set in filteredSets"
        :key="set.id"
        @click="openSet(set.id)"
        class="group relative flex flex-col justify-between rounded-2xl border border-amber-500/25 bg-[#131823] p-5 transition duration-200 hover:-translate-y-1 hover:border-amber-400/85 hover:bg-[#171D2B] hover:shadow-xl hover:shadow-black/40 cursor-pointer"
      >
        <div class="flex items-center justify-between">
          <span
            class="rounded-md bg-slate-800/90 px-2 py-0.5 text-[10px] font-medium text-slate-400"
          >
            {{ set.series }}
          </span>
          <img
            v-if="set.symbol"
            :src="set.symbol"
            :alt="set.name"
            class="h-5 w-5 object-contain opacity-80 group-hover:opacity-100"
            @error="$event.target.style.display = 'none'"
          />
        </div>

        <div class="my-5 flex h-24 items-center justify-center px-2">
          <img
            v-if="getCurrentLogo(set)"
            :src="getCurrentLogo(set)"
            :alt="set.name"
            loading="lazy"
            class="max-h-full max-w-full object-contain drop-shadow-md transition duration-300 group-hover:scale-105"
            @error="handleLogoError(set)"
          />
          <span
            v-else
            class="text-center text-lg font-extrabold tracking-tight text-slate-200 group-hover:text-amber-300 transition"
          >
            {{ set.name }}
          </span>
        </div>

        <div class="space-y-2 border-t border-slate-800/70 pt-3">
          <div class="flex items-center justify-between gap-2">
            <h3
              class="truncate text-sm font-semibold text-white group-hover:text-amber-300 transition"
            >
              {{ set.name }}
            </h3>
            <span class="shrink-0 text-xs font-medium text-slate-400">
              {{ set.total }} cartas
            </span>
          </div>

          <div class="flex items-center justify-between text-[11px] text-slate-500">
            <span>ID: {{ set.id.toUpperCase() }}</span>
            <span class="text-amber-400/90 font-medium">
              {{ vault.getSetOwnedCount(set.id) }}/{{ set.total }}
            </span>
          </div>

          <div class="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              class="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300 transition-all duration-300"
              :style="{ width: `${getProgressPercent(set)}%` }"
            ></div>
          </div>
        </div>
      </article>
    </section>
  </div>
</template>
