import { NavLink, useLocation, useParams } from 'react-router-dom'

type Step = { path: string; title: string; panels: Record<string, string[]> }
const capture = { 'Gate camera': ['Camera', 'Capture time'], 'Plate recognition': ['Plate number', 'Confidence'], 'Vehicle and driver': ['Vehicle type', 'Driver'] }
const driver = { 'Driver information': ['Name', 'Contact', 'Licence number'], Documents: ['Registration', 'Insurance', 'Permit'] }
const weight = { Material: ['Material type', 'Challan number'], Weighbridge: ['Gross weight', 'Tare weight', 'Net weight'] }
const review = { Transaction: ['Record ID', 'Plate number', 'Status'], 'Security decision': ['Operator', 'Decision', 'Notes'] }
const inbound: Step[] = [
  { path: 'capture', title: 'Capture', panels: capture },
  { path: 'verify', title: 'Identify & verify', panels: driver },
  { path: 'material', title: 'Material / weight', panels: weight },
  { path: 'review', title: 'Review & confirm', panels: review },
]
const outbound: Step[] = [
  { path: 'capture', title: 'Capture & OCR', panels: capture },
  { path: 'documents', title: 'Driver & documents', panels: driver },
  { path: 'weight', title: 'Weighbridge', panels: weight },
  { path: 'match', title: 'Match transaction', panels: { 'Entry record': ['Transaction ID', 'Entry weight'], 'Exit record': ['Exit weight', 'Variance'] } },
  { path: 'review', title: 'Review & confirm', panels: review },
]

export function OperationalGate() {
  const { siteId } = useParams()
  const path = useLocation().pathname
  const exit = path.includes('/outbound/')
  const steps = exit ? outbound : inbound
  const stepName = path.split('/').pop()
  const current = steps.find(step => step.path === (stepName === 'success' ? 'review' : stepName)) ?? steps[0]
  return <div className="p-6 space-y-5">
    <h2>{exit ? 'Outbound' : 'Inbound'} · {current.title}</h2>
    <nav className="anpr-tabs" aria-label="Gate workflow steps">{steps.map((step, index) =>
      <NavLink className={'anpr-tab' + (current === step ? ' active' : '')} key={step.path} to={`/site/${siteId}/module/access/${exit ? 'outbound' : 'inbound'}/${step.path}`}>{index + 1}. {step.title}</NavLink>)}</nav>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{Object.entries(current.panels).map(([title, fields]) =>
      <section key={title} className="bg-white rounded-xl border border-slate-200 p-5">
        <h3>{title}</h3><dl>{fields.map(field => <div className="flex justify-between py-3 border-b border-slate-200" key={field}><dt>{field}</dt><dd>—</dd></div>)}</dl>
      </section>)}</div>
  </div>
}
