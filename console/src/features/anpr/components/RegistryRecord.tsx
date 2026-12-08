export function RegistryRecord({ title, fields, sections, backLabel, onBack }: {
  title: string
  fields: Record<string, string | undefined>
  sections: string[]
  backLabel: string
  onBack: () => void
}) {
  return <div className="p-6 space-y-5">
    <button type="button" onClick={onBack}>{backLabel}</button>
    <section className="bg-white rounded-xl border border-slate-200 p-5">
      <h2>{title}</h2>
      <dl>{Object.entries(fields).map(([label, value]) =>
        <div className="flex justify-between py-3" key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>
      )}</dl>
    </section>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {sections.map(section => <section className="bg-white rounded-xl border border-slate-200 p-5" key={section}><h3>{section}</h3><p>—</p></section>)}
    </div>
  </div>
}
