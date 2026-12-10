const BASE_URL = 'https://api.tcgdex.net/v2/en'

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
