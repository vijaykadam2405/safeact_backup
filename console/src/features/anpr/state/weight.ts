export function inboundWeight(gross: string, tare: string) {
  const grossKg = Number(gross.replaceAll(',', ''))
  const tareKg = Number(tare.replaceAll(',', ''))
  const valid = gross.trim() !== '' && tare.trim() !== '' && Number.isFinite(grossKg) && Number.isFinite(tareKg) && grossKg > 0 && tareKg >= 0 && grossKg >= tareKg
  return { grossKg, tareKg, netKg: valid ? grossKg - tareKg : null, valid }
}

export function parseWeightToKg(raw: string | number | undefined): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null
  if (!raw) return null
  const text = String(raw).trim()
  if (!text) return null
  const numeric = Number(text.replace(/[^\d.-]/g, ''))
  if (!Number.isFinite(numeric)) return null
  return /\b(ton|tons|mt)\b/i.test(text) ? Math.round(numeric * 1000) : Math.round(numeric)
}

export function outboundWeights(params: {
  gross: string
  tare: string
  declared: string
  entryGross?: string
  unit?: string
  tolerance?: string
}) {
  const multiplier = params.unit && /\b(ton|mt)\b/i.test(params.unit) ? 1000 : 1
  const parseInput = (val: string) => {
    const cleaned = val.replaceAll(',', '').trim()
    if (!cleaned) return null
    const n = Number(cleaned)
    return Number.isFinite(n) && n > 0 ? Math.round(n * multiplier) : null
  }
  const grossKg = parseInput(params.gross)
  const tareKg = parseInput(params.tare)
  const declaredKg = parseInput(params.declared) ?? parseWeightToKg(params.declared) ?? 0
  const entryGrossKg = parseWeightToKg(params.entryGross) ?? grossKg ?? 0
  const valid = grossKg !== null && tareKg !== null && grossKg > 0 && tareKg > 0 && grossKg >= tareKg
  const netKg = valid ? grossKg - tareKg : null
  const toleranceText = params.tolerance ?? '±200 kg'
  const tolKg = toleranceText.includes('%')
    ? Math.round(declaredKg * ((parseFloat(toleranceText.replace(/[^0-9.]/g, '')) || 1) / 100))
    : (parseFloat(toleranceText.replace(/[^0-9]/g, '')) || 200)
  const varianceKg = netKg !== null && declaredKg > 0 ? netKg - declaredKg : null
  const variancePct = varianceKg !== null && declaredKg > 0 ? (varianceKg / declaredKg) * 100 : null
  const withinTolerance = varianceKg !== null ? Math.abs(varianceKg) <= tolKg : true
  return {
    grossKg,
    tareKg,
    netKg,
    declaredKg,
    entryGrossKg,
    tolKg,
    varianceKg,
    variancePct,
    withinTolerance,
    valid,
  }
}

export function formatTons(kg: number): string {
  return `${(kg / 1000).toFixed(2)} Tons`
}
