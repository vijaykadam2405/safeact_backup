export function inboundWeight(gross: string, tare: string) {
  const grossKg = Number(gross.replaceAll(',', ''))
  const tareKg = Number(tare.replaceAll(',', ''))
  const valid = gross.trim() !== '' && tare.trim() !== '' && Number.isFinite(grossKg) && Number.isFinite(tareKg) && grossKg > 0 && tareKg >= 0 && grossKg >= tareKg
  return { grossKg, tareKg, netKg: valid ? grossKg - tareKg : null, valid }
}
