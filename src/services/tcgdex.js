const BASE_URL = 'https://api.tcgdex.net/v2/en'
const PTCG_CDN = 'https://images.pokemontcg.io'

let cachedSets = null

export async function fetchAllSets() {
  if (cachedSets) return cachedSets
  const res = await fetch(`${BASE_URL}/sets`)
  if (!res.ok) throw new Error('Error al obtener las expansiones de TCGdex')
  const data = await res.json()
  cachedSets = Array.isArray(data) ? [...data].reverse() : []
  return cachedSets
}

export async function searchCardsByName(nameQuery) {
  const res = await fetch(`${BASE_URL}/cards?name=${encodeURIComponent(nameQuery)}`)
  if (!res.ok) throw new Error('Error buscando cartas en TCGdex')
  const data = await res.json()
  return Array.isArray(data) ? data : []
}

// Diccionario de traducción de IDs de TCGdex -> IDs del CDN de images.pokemontcg.io
const EXPLICIT_SET_MAP = {
  // Scarlet & Violet
  sv01: 'sv1',
  sv02: 'sv2',
  sv03: 'sv3',
  'sv03.5': 'sv3pt5',
  sv04: 'sv4',
  'sv04.5': 'sv4pt5',
  sv05: 'sv5',
  sv06: 'sv6',
  'sv06.5': 'sv6pt5',
  sv07: 'sv7',
  sv08: 'sv8',
  'sv08.5': 'sv8pt5',
  sv09: 'sv9',
  sv10: 'sv10',
  svp: 'svp',
  sve: 'sve',

  // Sword & Shield + Galarian / Trainer Galleries + Shiny Vault
  swsh1: 'swsh1',
  swsh2: 'swsh2',
  swsh3: 'swsh3',
  'swsh3.5': 'swsh35',
  swsh4: 'swsh4',
  'swsh4.5': 'swsh45',
  swsh45sv: 'swsh45sv',
  'swsh4.5sv': 'swsh45sv',
  swsh5: 'swsh5',
  swsh6: 'swsh6',
  swsh7: 'swsh7',
  swsh8: 'swsh8',
  swsh9: 'swsh9',
  swsh9tg: 'swsh9tg',
  swsh10: 'swsh10',
  swsh10tg: 'swsh10tg',
  swsh11: 'swsh11',
  swsh11tg: 'swsh11tg',
  swsh12: 'swsh12',
  swsh12tg: 'swsh12tg',
  'swsh12.5': 'swsh12pt5',
  'swsh12.5gg': 'swsh12pt5gg',
  swsh125gg: 'swsh12pt5gg',
  swshp: 'swshp',
  cel25: 'cel25',
  cel25c: 'cel25c',

  // Sun & Moon + Shiny Vault + Dragon Majesty + Shining Legends
  sm1: 'sm1',
  sm2: 'sm2',
  sm3: 'sm3',
  'sm3.5': 'sm35',
  sm4: 'sm4',
  sm5: 'sm5',
  sm6: 'sm6',
  sm7: 'sm7',
  'sm7.5': 'sm75',
  sm8: 'sm8',
  sm9: 'sm9',
  sm10: 'sm10',
  sm11: 'sm11',
  sm115: 'sm115',
  'sm11.5': 'sm115',
  sm12: 'sm12',
  sma: 'sma',
  smp: 'smp',
  det1: 'det1',

  // XY / BW / Clásicas / Especiales
  xy0: 'xy0',
  xyp: 'xyp',
  g1: 'g1',
  g1rc: 'g1',
  dc1: 'dc1',
  bw11: 'bw11',
  bw11rc: 'bw11',
  bwp: 'bwp',
  dv1: 'dv1',
  col1: 'col1',
  hgssp: 'hsp',
  dpp: 'dpp',
  basep: 'basep',
  bp: 'bp',
  bog: 'bp',
  si1: 'si1',
  lc: 'base6',
  base6: 'base6',

  // McDonald's Collections
  '2011bw': 'mcd11',
  '2012bw': 'mcd12',
  '2014xy': 'mcd14',
  '2015xy': 'mcd15',
  '2016xy': 'mcd16',
  '2017sm': 'mcd17',
  '2018sm': 'mcd18',
  '2019sm': 'mcd19',
  '2021swsh': 'mcd21',
  '2022swsh': 'mcd22',
  '2023sv': 'mcd21',
  '2024sv': 'mcd21',
  mcd11: 'mcd11',
  mcd12: 'mcd12',
  mcd14: 'mcd14',
  mcd15: 'mcd15',
  mcd16: 'mcd16',
  mcd17: 'mcd17',
  mcd18: 'mcd18',
  mcd19: 'mcd19',
  mcd21: 'mcd21',
  mcd22: 'mcd22',
}

// Solo sets con logo oficial confirmado en images.pokemontcg.io
const VERIFIED_LOGO_SETS = new Set([
  'sv05',
  'svp',
  'sve',
  'swsh45sv',
  'swsh4.5sv',
  'swsh9tg',
  'swsh10tg',
  'swsh11tg',
  'swsh12tg',
  'swsh12.5gg',
  'swsh125gg',
  'cel25c',
  'sm3.5',
  'sm7.5',
  'sma',
  'g1rc',
  'bw11rc',
  'bp',
  'bog',
  '2011bw',
  '2012bw',
  '2014xy',
  '2015xy',
  '2016xy',
  '2017sm',
  '2018sm',
  '2019sm',
  '2021swsh',
  '2022swsh',
  '2023sv',
  '2024sv',
  'mcd11',
  'mcd12',
  'mcd14',
  'mcd15',
  'mcd16',
  'mcd17',
  'mcd18',
  'mcd19',
  'mcd21',
  'mcd22',
])

// Solo sets con escaneos de carta confirmados en images.pokemontcg.io (sin reversos genéricos)
const VERIFIED_CARD_IMAGE_SETS = new Set([
  'swsh45sv',
  'swsh4.5sv',
  'swsh9tg',
  'swsh10tg',
  'swsh11tg',
  'swsh12tg',
  'swsh12.5gg',
  'swsh125gg',
  'cel25c',
  'sma',
  '2021swsh',
  '2022swsh',
])

export function mapSetIdToPtcg(rawSetId) {
  if (!rawSetId) return ''
  const lower = String(rawSetId).toLowerCase().trim()
  if (EXPLICIT_SET_MAP[lower]) return EXPLICIT_SET_MAP[lower]

  return lower.replace(/^sv0(\d)/, 'sv$1').replace(/\.5/g, 'pt5')
}

export function getSetLogoCandidates(setId, tcgdexLogoBase) {
  const candidates = []
  if (tcgdexLogoBase) {
    candidates.push(tcgdexLogoBase.endsWith('.png') ? tcgdexLogoBase : `${tcgdexLogoBase}.png`)
  }
  const lowerSet = String(setId || '')
    .toLowerCase()
    .trim()
  const mapped = mapSetIdToPtcg(lowerSet)
  if (VERIFIED_LOGO_SETS.has(lowerSet) && mapped) {
    candidates.push(`${PTCG_CDN}/${mapped}/logo.png`)
  }
  return [...new Set(candidates)]
}

export function getCardImageCandidates(setId, localId, tcgdexImageBase) {
  const candidates = []
  if (tcgdexImageBase) {
    const cleanBase = tcgdexImageBase.replace(/\/(high\.webp|low\.png)$/, '')
    candidates.push(`${cleanBase}/high.webp`)
    candidates.push(`${cleanBase}/low.png`)
  }

  const lowerSet = String(setId || '')
    .toLowerCase()
    .trim()
  const mappedSet = mapSetIdToPtcg(lowerSet)
  const rawLocal = String(localId || '').trim()

  if (VERIFIED_CARD_IMAGE_SETS.has(lowerSet) && mappedSet && rawLocal) {
    const normalizedLocal = /^\d+$/.test(rawLocal) ? String(parseInt(rawLocal, 10)) : rawLocal
    candidates.push(`${PTCG_CDN}/${mappedSet}/${normalizedLocal}_hires.png`)
    candidates.push(`${PTCG_CDN}/${mappedSet}/${normalizedLocal}.png`)
  }

  return [...new Set(candidates)]
}

// Subsets que en TCGdex aparecen con 0 cartas porque están dentro del set padre
export const PARENT_SUBSET_FALLBACKS = {
  bw11rc: { parentSetId: 'bw11', prefix: 'RC' },
  g1rc: { parentSetId: 'g1', prefix: 'RC' },
}
