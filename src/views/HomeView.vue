<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useVaultStore } from '@/stores/vault'

const router = useRouter()
const vault = useVaultStore()

const sets = ref([])
const loading = ref(true)
const error = ref(null)
const selectedSeries = ref('All')

onMounted(async () => {
  try {
    const response = await fetch('https://api.tcgdex.net/v2/en/sets')
    if (!response.ok) throw new Error('Error al conectar con TCGdex')
    const data = await response.json()

    sets.value = data.reverse().map((set) => ({
      id: set.id,
      name: set.name,
      series: set.serie?.name || 'Especiales / Otros',
      total: set.cardCount?.total || 0,
      logo: set.logo ? `${set.logo}.png` : null,
      symbol: set.symbol ? `${set.symbol}.png` : null,
    }))
  } catch (err) {
    error.value = 'No se pudieron cargar las expansiones. Revisa tu conexión.'
    console.error(err)
  } finally {
    loading.value = false
  }
})

const availableSeries = computed(() => {
  const unique = [...new Set(sets.value.map((set) => set.series))]
  return ['All', ...unique]
})

const filteredSets = computed(() => {
  if (selectedSeries.value === 'All') return sets.value
  return sets.value.filter((set) => set.series === selectedSeries.value)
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
  <div class="space-y-8">
    <section
      class="rounded-2xl border border-slate-800/80 bg-gradient-to-r from-[#131824] via-[#161C2B] to-[#121622] p-6 shadow-lg"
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
          <p class="mt-1 text-sm text-slate-400">
            Haz clic en cualquier expansión para ver todas sus cartas con precios reales de
            Cardmarket y eBay.
          </p>
        </div>

        <div
          class="grid grid-cols-3 gap-4 sm:gap-8 border-t border-slate-800 pt-4 md:border-t-0 md:pt-0"
        >
          <div>
            <p class="text-xs text-slate-400">Valor Estimado</p>
            <p class="mt-1 text-xl font-bold text-emerald-400">
              €{{ vault.totalValue.toFixed(2) }}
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

    <section class="space-y-4">
      <div class="flex items-center justify-between">
        <h2 class="text-lg font-semibold text-white">Expansiones Oficiales</h2>
        <span class="text-xs text-slate-400">Mostrando {{ filteredSets.length }} expansiones</span>
      </div>

      <div class="flex flex-wrap gap-2">
        <button
          v-for="series in availableSeries"
          :key="series"
          @click="selectedSeries = series"
          :class="[
            'rounded-xl px-3.5 py-1.5 text-xs font-medium transition cursor-pointer',
            selectedSeries === series
              ? 'bg-amber-500 text-slate-950 font-semibold shadow-md shadow-amber-500/20'
              : 'border border-slate-800 bg-[#141923] text-slate-300 hover:border-slate-700 hover:text-white',
          ]"
        >
          {{ series === 'All' ? 'Todas las expansiones' : series }}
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
        class="group relative flex flex-col justify-between rounded-2xl border border-slate-800/80 bg-[#131823] p-5 transition duration-200 hover:-translate-y-1 hover:border-amber-500/50 hover:bg-[#171D2B] hover:shadow-xl hover:shadow-black/40 cursor-pointer"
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
            v-if="set.logo"
            :src="set.logo"
            :alt="set.name"
            loading="lazy"
            class="max-h-full max-w-full object-contain drop-shadow-md transition duration-300 group-hover:scale-105"
            @error="$event.target.style.display = 'none'"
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
