<script setup>
import { ref, computed, watch } from 'vue'
import {
  useVaultStore,
  LANGUAGES,
  RAW_CONDITIONS,
  GRADING_COMPANIES,
  GRADE_LEVELS,
} from '@/stores/vault'
import PriceChart from '@/components/PriceChart.vue'

const props = defineProps({
  card: {
    type: Object,
    default: null,
  },
  mode: {
    type: String,
    default: 'browse',
  },
})

const emit = defineEmits(['close', 'acquired'])

const vault = useVaultStore()

const workingCard = ref(null)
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
  if (!workingCard.value) return
  const base = Number(workingCard.value.price) || 0
  const eur = calcBaseEur(
    base,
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

const hydrateCardDetail = async (targetCard) => {
  if (!targetCard?.id || targetCard.priceLoaded) return
  try {
    const res = await fetch('https://api.tcgdex.net/v2/en/cards/' + targetCard.id)
    if (!res.ok) return
    const detail = await res.json()
    const market = extractRealMarketPrice(detail)
    const parts = String(targetCard.id || '').split('-')
    const fallbackSetId = parts.length > 1 ? parts.slice(0, -1).join('-') : ''

    if (workingCard.value && workingCard.value.id === targetCard.id) {
      workingCard.value = {
        ...workingCard.value,
        rarity: detail.rarity && detail.rarity !== 'None' ? detail.rarity : 'Edición Especial',
        price: market.price ?? workingCard.value.price ?? 0,
        priceSource: market.source,
        pricingRaw: detail.pricing || null,
        setId: workingCard.value.setId || detail.set?.id || fallbackSetId,
        setName: workingCard.value.setName || detail.set?.name || fallbackSetId.toUpperCase(),
        image: workingCard.value.image || (detail.image ? detail.image + '/high.webp' : null),
        priceLoaded: true,
      }
      recalculatePrice()
    }
  } catch {
    // silencioso
  }
}

watch(
  () => props.card,
  (newCard) => {
    if (!newCard) {
      workingCard.value = null
      return
    }

    const parts = String(newCard.id || '').split('-')
    const fallbackSetId = parts.length > 1 ? parts.slice(0, -1).join('-') : ''
    const rawImg = newCard.image
    const normalizedImage = !rawImg
      ? null
      : rawImg.endsWith('.webp') || rawImg.endsWith('.png')
        ? rawImg
        : `${rawImg}/high.webp`

    workingCard.value = {
      ...newCard,
      image: normalizedImage,
      setId: newCard.setId || fallbackSetId,
      setName: newCard.setName || fallbackSetId.toUpperCase(),
      rarity: newCard.rarity || 'Pokémon TCG',
      price: typeof newCard.price === 'number' ? newCard.price : 0,
    }

    selectedLang.value = newCard.language || 'ES'
    conditionType.value = newCard.conditionType || 'raw'
    selectedRaw.value = newCard.rawCondition || 'NM'
    selectedCompany.value = newCard.gradingCompany || 'PSA'
    selectedGrade.value = newCard.grade || '10'
    optionalPurchasePrice.value = ''
    showTrendChart.value = false

    recalculatePrice()
    hydrateCardDetail(workingCard.value)
  },
  { immediate: true },
)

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

const currentModalVaultKey = computed(() => {
  if (!workingCard.value) return ''
  return vault.buildVaultKey(workingCard.value.id, {
    langCode: selectedLang.value,
    conditionType: conditionType.value,
    rawCondition: selectedRaw.value,
    gradingCompany: selectedCompany.value,
    grade: selectedGrade.value,
  })
})

const isCurrentInWishlist = computed(() => vault.isInWishlist(currentModalVaultKey.value))

const toggleCurrentWishlist = () => {
  if (!workingCard.value) return
  vault.toggleWishlist(workingCard.value, {
    langCode: selectedLang.value,
    conditionType: conditionType.value,
    rawCondition: selectedRaw.value,
    gradingCompany: selectedCompany.value,
    grade: selectedGrade.value,
    customPrice: vault.toBaseEur(editablePrice.value),
  })
}

const confirmAddToVault = () => {
  if (!workingCard.value) return
  const hasPaid =
    optionalPurchasePrice.value !== '' &&
    optionalPurchasePrice.value !== null &&
    !isNaN(Number(optionalPurchasePrice.value))

  vault.addCard(
    { ...workingCard.value },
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

  if (props.mode === 'acquire' && props.card?.vaultKey) {
    vault.removeFromWishlist(props.card.vaultKey)
    emit('acquired')
  }

  emit('close')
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
  if (!workingCard.value) return []
  const base = Number(workingCard.value.price) || 0
  return [
    { label: 'Raw NM', price: calcBaseEur(base, selectedLang.value, 'raw', 'NM', 'PSA', '10') },
    { label: 'PSA 8', price: calcBaseEur(base, selectedLang.value, 'graded', 'NM', 'PSA', '8') },
    { label: 'PSA 9', price: calcBaseEur(base, selectedLang.value, 'graded', 'NM', 'PSA', '9') },
    { label: 'PSA 10', price: calcBaseEur(base, selectedLang.value, 'graded', 'NM', 'PSA', '10') },
  ]
})

const cardTrendPoints = computed(() => {
  if (!workingCard.value) return []
  const cm = workingCard.value.pricingRaw?.cardmarket
  const base = Number(workingCard.value.price) || 0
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

const getEbaySoldUrl = (card) => {
  if (!card) return '#'
  const gradeTerm =
    conditionType.value === 'graded' ? selectedCompany.value + ' ' + selectedGrade.value : ''
  const langName = LANGUAGES.find((l) => l.code === selectedLang.value)?.name || ''
  const query = encodeURIComponent(
    ('Pokemon ' + card.name + ' ' + (card.localId || '') + ' ' + gradeTerm + ' ' + langName).trim(),
  )
  return 'https://www.ebay.es/sch/i.html?_nkw=' + query + '&LH_Sold=1&LH_Complete=1'
}

const getCardmarketUrl = (card) => {
  if (!card) return '#'
  const query = encodeURIComponent((card.name + ' ' + (card.localId || '')).trim())
  return 'https://www.cardmarket.com/es/Pokemon/Products/Search?searchString=' + query
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="workingCard"
      @click.self="$emit('close')"
      class="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm overflow-y-auto"
    >
      <div
        class="my-auto w-full max-w-2xl rounded-2xl border border-slate-700 bg-[#131824] p-5 sm:p-6 shadow-2xl"
      >
        <div class="flex flex-col gap-5 sm:flex-row">
          <div class="mx-auto w-44 shrink-0 space-y-3">
            <img
              v-if="workingCard.image"
              :src="workingCard.image"
              :alt="workingCard.name"
              class="w-full rounded-xl shadow-lg"
            />
            <div class="rounded-xl border border-slate-800 bg-[#0D111A] p-2.5 space-y-1.5">
              <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400 text-center">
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
                <span class="text-xs font-semibold text-amber-400">{{ workingCard.setName }}</span>
                <h2 class="text-lg font-bold text-white">
                  #{{ workingCard.localId }} {{ workingCard.name }}
                </h2>
                <p class="text-xs text-slate-400">{{ workingCard.rarity }}</p>
              </div>
              <button
                type="button"
                @click="$emit('close')"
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
                  <span class="text-xs font-bold text-emerald-400">{{ vault.currencySymbol }}</span>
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
                :href="getEbaySoldUrl(workingCard)"
                target="_blank"
                rel="noopener noreferrer"
                class="flex items-center justify-center rounded-xl border border-blue-500/30 bg-blue-500/10 py-2 text-xs font-semibold text-blue-300 hover:bg-blue-500/20 transition"
              >
                eBay vendidas ({{ selectedConditionLabel }}) ↗
              </a>
              <a
                :href="getCardmarketUrl(workingCard)"
                target="_blank"
                rel="noopener noreferrer"
                class="flex items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition"
              >
                Ver Cardmarket ↗
              </a>
            </div>

            <div class="flex items-center gap-2">
              <button
                v-if="mode === 'browse'"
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
                {{
                  mode === 'acquire'
                    ? `✓ Confirmar (${selectedLangFlag} ${selectedLang} · ${selectedConditionLabel} · ${vault.currencySymbol}${Number(editablePrice).toFixed(2)})`
                    : `+ Guardar (${selectedLangFlag} ${selectedLang} · ${selectedConditionLabel} · ${vault.currencySymbol}${Number(editablePrice).toFixed(2)})`
                }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
