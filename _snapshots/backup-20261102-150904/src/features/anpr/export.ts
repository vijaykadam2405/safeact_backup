export function exportCsv(name: string, rows: (string | number)[][]) {
  const contents = '\uFEFF' + rows.map(row => row.map(value => {
    const text = String(value)
    return `"${(/^[=+@-]/.test(text) ? "'" : '') + text.replaceAll('"', '""')}"`
  }).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([contents], { type: 'text/csv;charset=utf-8' }))
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = name; anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
