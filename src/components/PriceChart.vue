<script setup>
import { ref, computed } from 'vue'
import { useVaultStore } from '@/stores/vault'

const props = defineProps({
  title: { type: String, default: 'Evolución' },
  points: { type: Array, default: () => [] },
  ranges: { type: Array, default: () => ['7D', '1M', '6M', '1A', 'Todo'] },
  defaultRange: { type: String, default: 'Todo' },
  compact: { type: Boolean, default: false },
})

const vault = useVaultStore()
const selectedRange = ref(props.defaultRange)
const hoveredIndex = ref(null)

const filteredPoints = computed(() => {
  const list = Array.isArray(props.points) ? props.points : []
  if (list.length <= 1 || selectedRange.value === 'Todo') return list

  const counts = { '7D': 7, '1M': 30, '6M': 180, '1A': 365 }
  const limit = counts[selectedRange.value] || list.length
  return list.slice(-limit)
})

const chartSeries = computed(() => {
  const pts = filteredPoints.value
  if (pts.length === 0) return []
  if (pts.length === 1) {
    return [
      { ...pts[0], label: 'Inicio' },
      { ...pts[0], label: pts[0].label || 'Hoy' },
    ]
  }
  return pts
})

const width = 600
const height = computed(() => (props.compact ? 64 : 96))
const padX = 8
const padY = 10

const minMax = computed(() => {
  const vals = chartSeries.value.flatMap((p) =>
    p.invested !== undefined && p.invested !== null ? [p.value, p.invested] : [p.value],
  )
  if (vals.length === 0) return { min: 0, max: 10 }
  const rawMin = Math.min(...vals)
  const rawMax = Math.max(...vals)
  if (rawMin === rawMax) {
    return { min: Math.max(0, rawMin * 0.85), max: rawMax * 1.15 || 10 }
  }
  const margin = (rawMax - rawMin) * 0.18
  return { min: Math.max(0, rawMin - margin), max: rawMax + margin }
})

const getCoords = (index, val) => {
  const total = chartSeries.value.length
  const usableW = width - padX * 2
  const usableH = height.value - padY * 2
  const x = padX + (total > 1 ? (index / (total - 1)) * usableW : usableW / 2)
  const ratio = (val - minMax.value.min) / (minMax.value.max - minMax.value.min || 1)
  const y = padY + usableH - ratio * usableH
  return { x, y }
}

const valuePoints = computed(() =>
  chartSeries.value.map((p, i) => ({
    ...p,
    ...getCoords(i, Number(p.value) || 0),
  })),
)

const investedPoints = computed(() =>
  chartSeries.value
    .filter((p) => p.invested !== undefined && p.invested !== null)
    .map((p, i) => ({
      ...p,
      ...getCoords(i, Number(p.invested) || 0),
    })),
)

const linePath = computed(() => {
  if (valuePoints.value.length === 0) return ''
  return valuePoints.value.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
})

const areaPath = computed(() => {
  if (valuePoints.value.length === 0) return ''
  const first = valuePoints.value[0]
  const last = valuePoints.value[valuePoints.value.length - 1]
  return `${linePath.value} L ${last.x} ${height.value - padY} L ${first.x} ${height.value - padY} Z`
})

const investedLinePath = computed(() => {
  if (investedPoints.value.length < 2) return ''
  return investedPoints.value.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
})

const activePoint = computed(() => {
  if (valuePoints.value.length === 0) return null
  const idx =
    hoveredIndex.value !== null && valuePoints.value[hoveredIndex.value]
      ? hoveredIndex.value
      : valuePoints.value.length - 1
  return valuePoints.value[idx]
})

const variation = computed(() => {
  if (chartSeries.value.length < 2) return { diff: 0, pct: 0 }
  const first = Number(chartSeries.value[0].value) || 0
  const last = Number(chartSeries.value[chartSeries.value.length - 1].value) || 0
  const diff = Number((last - first).toFixed(2))
  const pct = first > 0 ? Number(((diff / first) * 100).toFixed(1)) : 0
  return { diff, pct }
})

const handleChartHover = (event) => {
  if (valuePoints.value.length === 0) return
  const rect = event.currentTarget.getBoundingClientRect()
  const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / (rect.width || 1)))
  hoveredIndex.value = Math.round(ratio * (valuePoints.value.length - 1))
}
</script>

<template>
  <div class="rounded-xl border border-slate-800/80 bg-[#0D111A] px-4 py-2.5 space-y-1.5">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-1.5 text-xs">
        <span class="font-bold uppercase tracking-wider text-slate-400 text-[11px]">
          {{ title }}
        </span>
        <span
          v-if="chartSeries.length >= 2"
          :class="[
            'rounded px-1.5 py-0.5 text-[10px] font-bold',
            variation.diff >= 0
              ? 'bg-emerald-500/15 text-emerald-400'
              : 'bg-rose-500/15 text-rose-400',
          ]"
        >
          {{ variation.diff >= 0 ? '+' : '' }}{{ vault.formatPrice(variation.diff) }} ({{
            variation.pct >= 0 ? '+' : ''
          }}{{ variation.pct }}%)
        </span>
        <span v-if="activePoint" class="text-[11px] text-slate-400">
          · {{ activePoint.label }}:
          <strong class="text-emerald-400">{{ vault.formatPrice(activePoint.value) }}</strong>
          <span
            v-if="activePoint.invested !== undefined && activePoint.invested !== null"
            class="ml-1 text-amber-300/90"
          >
            (Inv: {{ vault.formatPrice(activePoint.invested) }})
          </span>
        </span>
      </div>

      <div
        v-if="ranges.length > 0"
        class="flex items-center rounded-lg border border-slate-800 bg-[#131824] p-0.5 text-[10px] font-bold"
      >
        <button
          v-for="r in ranges"
          :key="r"
          type="button"
          @click="selectedRange = r"
          :class="[
            'rounded-md px-2 py-0.5 transition cursor-pointer',
            selectedRange === r
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-400 hover:text-slate-200',
          ]"
        >
          {{ r }}
        </button>
      </div>
    </div>

    <div v-if="valuePoints.length > 0" class="w-full overflow-hidden">
      <svg
        :viewBox="`0 0 ${width} ${height}`"
        :class="['w-full block cursor-crosshair', compact ? 'h-9' : 'h-20']"
        preserveAspectRatio="none"
        @mousemove="handleChartHover"
        @mouseleave="hoveredIndex = null"
      >
        <defs>
          <linearGradient id="hvChartArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#10B981" stop-opacity="0.25" />
            <stop offset="100%" stop-color="#10B981" stop-opacity="0.0" />
          </linearGradient>
        </defs>

        <line
          :x1="padX"
          :y1="height - padY"
          :x2="width - padX"
          :y2="height - padY"
          stroke="#1E293B"
          stroke-width="1"
        />

        <path :d="areaPath" fill="url(#hvChartArea)" />

        <path
          v-if="investedLinePath"
          :d="investedLinePath"
          fill="none"
          stroke="#F59E0B"
          stroke-width="1.8"
          stroke-dasharray="5 4"
          vector-effect="non-scaling-stroke"
        />

        <path
          :d="linePath"
          fill="none"
          stroke="#10B981"
          stroke-width="2.2"
          stroke-linecap="round"
          stroke-linejoin="round"
          vector-effect="non-scaling-stroke"
        />
      </svg>

      <div class="mt-0.5 flex items-center justify-between text-[10px] text-slate-500">
        <span>{{ valuePoints[0]?.label }}</span>
        <div v-if="investedLinePath" class="flex items-center gap-3">
          <span class="flex items-center gap-1 text-emerald-400">
            <span class="h-1.5 w-2.5 rounded-full bg-emerald-400"></span> Mercado
          </span>
          <span class="flex items-center gap-1 text-amber-400">
            <span class="h-0.5 w-2.5 border-t border-dashed border-amber-400"></span> Invertido
          </span>
        </div>
        <span>{{ valuePoints[valuePoints.length - 1]?.label }}</span>
      </div>
    </div>
  </div>
</template>
