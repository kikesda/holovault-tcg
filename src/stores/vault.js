import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'

export const LANGUAGES = [
  { code: 'ES', name: 'Español', flag: '🇪🇸', factor: 0.95 },
  { code: 'EN', name: 'Inglés', flag: '🇬🇧', factor: 1.0 },
  { code: 'JP', name: 'Japonés', flag: '🇯🇵', factor: 0.85 },
  { code: 'ZH', name: 'Chino', flag: '🇨🇳', factor: 0.7 },
  { code: 'FR', name: 'Francés', flag: '🇫🇷', factor: 0.8 },
  { code: 'DE', name: 'Alemán', flag: '🇩🇪', factor: 0.78 },
  { code: 'IT', name: 'Italiano', flag: '🇮🇹', factor: 0.72 },
  { code: 'PT', name: 'Portugués', flag: '🇵🇹', factor: 0.65 },
]

export const RAW_CONDITIONS = [
  { code: 'NM', label: 'NM (Impecable)', factor: 1.0 },
  { code: 'LP', label: 'EX / LP (Ligero uso)', factor: 0.75 },
  { code: 'MP', label: 'GD / MP (Jugada)', factor: 0.5 },
  { code: 'PL', label: 'PL / Poor (Dañada)', factor: 0.25 },
]

export const GRADING_COMPANIES = ['PSA', 'CGC', 'BGS', 'ACE', 'PCA']

export const GRADE_LEVELS = [
  { grade: '10', label: '10 Gem Mint', factor: 3.2 },
  { grade: '9.5', label: '9.5 Mint+', factor: 1.85 },
  { grade: '9', label: '9 Mint', factor: 1.3 },
  { grade: '8', label: '8 NM-MT', factor: 0.95 },
  { grade: '7', label: '7 NM', factor: 0.75 },
  { grade: '6', label: '6 EX-MT', factor: 0.55 },
]

const EUR_TO_USD_RATE = 1.08

export const useVaultStore = defineStore('vault', () => {
  const saved = localStorage.getItem('holovault_cards')
  const cards = ref(saved ? JSON.parse(saved) : [])

  const savedWishlist = localStorage.getItem('holovault_wishlist')
  const wishlist = ref(savedWishlist ? JSON.parse(savedWishlist) : [])

  const savedHistory = localStorage.getItem('holovault_history')
  const portfolioHistory = ref(savedHistory ? JSON.parse(savedHistory) : [])

  const currency = ref(localStorage.getItem('holovault_currency') || 'EUR')
  const lastSelectedLang = ref(localStorage.getItem('holovault_last_lang') || 'ES')

  watch(currency, (val) => {
    localStorage.setItem('holovault_currency', val)
  })

  watch(lastSelectedLang, (val) => {
    localStorage.setItem('holovault_last_lang', val)
  })

  watch(
    cards,
    (newVal) => {
      localStorage.setItem('holovault_cards', JSON.stringify(newVal))
      recordPortfolioSnapshot()
    },
    { deep: true },
  )

  watch(
    wishlist,
    (newVal) => {
      localStorage.setItem('holovault_wishlist', JSON.stringify(newVal))
    },
    { deep: true },
  )

  watch(
    portfolioHistory,
    (newVal) => {
      localStorage.setItem('holovault_history', JSON.stringify(newVal))
    },
    { deep: true },
  )

  const currencySymbol = computed(() => (currency.value === 'USD' ? '$' : '€'))

  function convertAmount(eurAmount) {
    const val = Number(eurAmount) || 0
    return currency.value === 'USD'
      ? Number((val * EUR_TO_USD_RATE).toFixed(2))
      : Number(val.toFixed(2))
  }

  function toBaseEur(displayAmount) {
    const val = Number(displayAmount) || 0
    return currency.value === 'USD'
      ? Number((val / EUR_TO_USD_RATE).toFixed(2))
      : Number(val.toFixed(2))
  }

  function formatPrice(eurAmount) {
    const converted = convertAmount(eurAmount)
    return `${currencySymbol.value}${converted.toFixed(2)}`
  }

  function setCurrency(newCurr) {
    if (newCurr === 'EUR' || newCurr === 'USD') {
      currency.value = newCurr
    }
  }

  const totalCards = computed(() => cards.value.reduce((acc, item) => acc + item.quantity, 0))

  const totalValue = computed(() =>
    cards.value.reduce((acc, item) => acc + (Number(item.price) || 0) * item.quantity, 0),
  )

  const totalInvested = computed(() =>
    cards.value.reduce((acc, item) => {
      const paid =
        item.purchasePrice !== undefined && item.purchasePrice !== null
          ? Number(item.purchasePrice)
          : Number(item.price) || 0
      return acc + paid * item.quantity
    }, 0),
  )

  const totalProfit = computed(() => Number((totalValue.value - totalInvested.value).toFixed(2)))

  const profitPercentage = computed(() => {
    if (totalInvested.value <= 0) return 0
    return Number(((totalProfit.value / totalInvested.value) * 100).toFixed(1))
  })

  // Métricas de Wishlist
  const wishlistCount = computed(() => wishlist.value.length)
  const wishlistTotalValue = computed(() =>
    wishlist.value.reduce((acc, item) => acc + (Number(item.price) || 0), 0),
  )

  function recordPortfolioSnapshot() {
    const today = new Date().toISOString().slice(0, 10)
    const entry = {
      date: today,
      value: Number(totalValue.value.toFixed(2)),
      invested: Number(totalInvested.value.toFixed(2)),
    }
    const idx = portfolioHistory.value.findIndex((h) => h.date === today)
    if (idx !== -1) {
      portfolioHistory.value[idx] = entry
    } else {
      portfolioHistory.value.push(entry)
    }
  }

  function calculateSuggestedPrice(basePrice, langCode, conditionType, rawCode, company, grade) {
    const base = Number(basePrice) || 0
    const langObj = LANGUAGES.find((l) => l.code === langCode) || LANGUAGES[0]

    let condFactor = 1
    if (conditionType === 'graded') {
      const gObj = GRADE_LEVELS.find((g) => g.grade === grade) || GRADE_LEVELS[0]
      const companyBonus = company === 'PSA' || company === 'BGS' ? 1.0 : 0.88
      condFactor = gObj.factor * companyBonus
    } else {
      const rObj = RAW_CONDITIONS.find((r) => r.code === rawCode) || RAW_CONDITIONS[0]
      condFactor = rObj.factor
    }

    return Number((base * langObj.factor * condFactor).toFixed(2))
  }

  function buildVaultKey(cardId, options = {}) {
    const langCode = options.langCode || lastSelectedLang.value || 'ES'
    const conditionType = options.conditionType || 'raw'
    const rawCondition = options.rawCondition || 'NM'
    const gradingCompany = options.gradingCompany || 'PSA'
    const grade = options.grade || '10'
    const conditionTag = conditionType === 'graded' ? `${gradingCompany} ${grade}` : rawCondition
    return `${cardId}_${langCode}_${conditionTag.replace(/\s+/g, '')}`
  }

  function addCard(card, options = {}) {
    const langCode = options.langCode || lastSelectedLang.value || 'ES'
    const conditionType = options.conditionType || 'raw'
    const rawCondition = options.rawCondition || 'NM'
    const gradingCompany = options.gradingCompany || 'PSA'
    const grade = options.grade || '10'

    const langInfo = LANGUAGES.find((l) => l.code === langCode) || LANGUAGES[0]
    const conditionTag = conditionType === 'graded' ? `${gradingCompany} ${grade}` : rawCondition
    const vaultKey = `${card.id}_${langCode}_${conditionTag.replace(/\s+/g, '')}`

    const marketPrice =
      options.customPrice !== undefined &&
      options.customPrice !== null &&
      options.customPrice !== '' &&
      !isNaN(Number(options.customPrice))
        ? Number(Number(options.customPrice).toFixed(2))
        : calculateSuggestedPrice(
            card.price,
            langCode,
            conditionType,
            rawCondition,
            gradingCompany,
            grade,
          )

    const hasPaidInput =
      options.purchasePrice !== undefined &&
      options.purchasePrice !== null &&
      String(options.purchasePrice).trim() !== '' &&
      !isNaN(Number(options.purchasePrice))

    const paidPrice = hasPaidInput ? Number(Number(options.purchasePrice).toFixed(2)) : null

    const existing = cards.value.find((c) => c.vaultKey === vaultKey)
    if (existing) {
      if (paidPrice !== null) {
        const prevPaid =
          existing.purchasePrice !== null && existing.purchasePrice !== undefined
            ? Number(existing.purchasePrice)
            : Number(existing.price)
        const totalUnits = existing.quantity + 1
        existing.purchasePrice = Number(
          ((prevPaid * existing.quantity + paidPrice) / totalUnits).toFixed(2),
        )
      }
      existing.quantity++
      if (options.customPrice !== undefined) {
        existing.price = marketPrice
      }
    } else {
      cards.value.push({
        vaultKey,
        id: card.id,
        localId: card.localId || '',
        name: card.name,
        image: card.image,
        setId: card.setId,
        setName: card.setName,
        rarity: card.rarity || 'Standard',
        language: langInfo.code,
        languageName: langInfo.name,
        languageFlag: langInfo.flag,
        conditionType,
        conditionTag,
        rawCondition,
        gradingCompany: conditionType === 'graded' ? gradingCompany : null,
        grade: conditionType === 'graded' ? grade : null,
        price: marketPrice,
        purchasePrice: paidPrice,
        addedAt: new Date().toISOString(),
        quantity: 1,
      })
    }

    // Si estaba en la wishlist, la retiramos automáticamente al conseguirla
    removeFromWishlist(vaultKey)
  }

  function removeCard(vaultKey) {
    const index = cards.value.findIndex((c) => c.vaultKey === vaultKey || c.id === vaultKey)
    if (index !== -1) {
      if (cards.value[index].quantity > 1) {
        cards.value[index].quantity--
      } else {
        cards.value.splice(index, 1)
      }
    }
  }

  function updateCardPrice(vaultKey, newPriceEur) {
    const found = cards.value.find((c) => c.vaultKey === vaultKey || c.id === vaultKey)
    if (found && !isNaN(Number(newPriceEur)) && Number(newPriceEur) >= 0) {
      found.price = Number(newPriceEur)
    }
  }

  function updatePurchasePrice(vaultKey, newPaidEur) {
    const found = cards.value.find((c) => c.vaultKey === vaultKey || c.id === vaultKey)
    if (found) {
      if (newPaidEur === null || String(newPaidEur).trim() === '') {
        found.purchasePrice = null
      } else if (!isNaN(Number(newPaidEur)) && Number(newPaidEur) >= 0) {
        found.purchasePrice = Number(newPaidEur)
      }
    }
  }

  // --- ACCIONES DE WISHLIST ---
  function isInWishlist(vaultKey) {
    return wishlist.value.some((w) => w.vaultKey === vaultKey)
  }

  function toggleWishlist(card, options = {}) {
    const langCode = options.langCode || lastSelectedLang.value || 'ES'
    const conditionType = options.conditionType || 'raw'
    const rawCondition = options.rawCondition || 'NM'
    const gradingCompany = options.gradingCompany || 'PSA'
    const grade = options.grade || '10'

    const langInfo = LANGUAGES.find((l) => l.code === langCode) || LANGUAGES[0]
    const conditionTag = conditionType === 'graded' ? `${gradingCompany} ${grade}` : rawCondition
    const vaultKey = `${card.id}_${langCode}_${conditionTag.replace(/\s+/g, '')}`

    const existingIdx = wishlist.value.findIndex((w) => w.vaultKey === vaultKey)
    if (existingIdx !== -1) {
      wishlist.value.splice(existingIdx, 1)
      return false
    }

    const marketPrice =
      options.customPrice !== undefined &&
      options.customPrice !== null &&
      options.customPrice !== '' &&
      !isNaN(Number(options.customPrice))
        ? Number(Number(options.customPrice).toFixed(2))
        : calculateSuggestedPrice(
            card.price,
            langCode,
            conditionType,
            rawCondition,
            gradingCompany,
            grade,
          )

    wishlist.value.push({
      vaultKey,
      id: card.id,
      localId: card.localId || '',
      name: card.name,
      image: card.image,
      setId: card.setId,
      setName: card.setName,
      rarity: card.rarity || 'Standard',
      language: langInfo.code,
      languageName: langInfo.name,
      languageFlag: langInfo.flag,
      conditionType,
      conditionTag,
      rawCondition,
      gradingCompany: conditionType === 'graded' ? gradingCompany : null,
      grade: conditionType === 'graded' ? grade : null,
      price: marketPrice,
      addedAt: new Date().toISOString(),
    })
    return true
  }

  function removeFromWishlist(vaultKey) {
    const idx = wishlist.value.findIndex((w) => w.vaultKey === vaultKey || w.id === vaultKey)
    if (idx !== -1) {
      wishlist.value.splice(idx, 1)
    }
  }

  function moveWishlistToCollection(vaultKey) {
    const item = wishlist.value.find((w) => w.vaultKey === vaultKey)
    if (!item) return
    addCard(item, {
      langCode: item.language,
      conditionType: item.conditionType,
      rawCondition: item.rawCondition,
      gradingCompany: item.gradingCompany,
      grade: item.grade,
      customPrice: item.price,
    })
  }

  function getCardQuantity(cardId) {
    return cards.value.filter((c) => c.id === cardId).reduce((acc, c) => acc + c.quantity, 0)
  }

  function getSetOwnedCount(setId) {
    const uniqueIds = new Set(cards.value.filter((c) => c.setId === setId).map((c) => c.id))
    return uniqueIds.size
  }

  return {
    cards,
    wishlist,
    portfolioHistory,
    currency,
    currencySymbol,
    lastSelectedLang,
    totalCards,
    totalValue,
    totalInvested,
    totalProfit,
    profitPercentage,
    wishlistCount,
    wishlistTotalValue,
    setCurrency,
    convertAmount,
    toBaseEur,
    formatPrice,
    calculateSuggestedPrice,
    buildVaultKey,
    addCard,
    removeCard,
    updateCardPrice,
    updatePurchasePrice,
    isInWishlist,
    toggleWishlist,
    removeFromWishlist,
    moveWishlistToCollection,
    getCardQuantity,
    getSetOwnedCount,
  }
})
