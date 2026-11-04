import { createElement, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { PLANTS } from '@/registry/fleet'
import { useSession } from '@/auth/SessionProvider'
import { contentOf, findNode, loadDesign, nodeText, SCREENS, type DesignNode } from './design'
import '@/styles/anpr-design.css'
import '@/styles/anpr.css'

type Entry = { id: string; date: string; category: string; action: string; reference: string; status: string }
type RecordRow = { id: string; name: string; detail: string; status: string; role?: 'Admin' | 'User' }
type Store = { version: 1; audit: Entry[]; vehicles: RecordRow[]; drivers: RecordRow[]; users: RecordRow[]; blacklist: RecordRow[]; inactive: string[]; grants: { plant: string; reports: boolean; analytics: boolean }[]; transactions: RecordRow[] }
const emptyStore: Store = { version: 1, audit: [], vehicles: [], drivers: [], users: [], blacklist: [], inactive: [], grants: [], transactions: [] }
const FLOW_IN = ['Capture', 'Identify & Verify', 'Material / Weight', 'Review & Confirm']
const NAV = [['dashboard', 'Dashboard', '▦'], ['inbound/capture', 'Inbound', '↳'], ['outbound/capture', 'Outbound', '↱'], ['cameras', 'Live Feed', '◉'], ['vehicles', 'Vehicles', '▱'], ['drivers', 'Drivers', '♙'], ['security', 'Security', '◇'], ['reports', 'Reports', '▥'], ['audit', 'Audit Logs', '☷'], ['users', 'Users', '♧'], ['settings', 'Settings', '⚙']]
const placeholder = /^(?:e\.g\.|Search|Enter |Full name|Full residential|Driver full|Registered owner|Transport company|RC number|MAT447X|TATNG1X|State-Year|Set initial|login username|user@|\+91 X|— Select|Select role|Any observations|Additional context)/i
const clean = (s: string) => s.replace(/\s+/g, ' ').trim()
const driverRecords: Record<string, string[]> = {
  'Rajesh Kumar': ['RK', 'DRV-98341', 'RJ-2418-2031-2345', 'RFID-GH-98341', '+91 98765 43210', '12 Mar 2031'],
  'Suresh Yadav': ['SY', 'DRV-72310', 'MH-1420-2029-9812', 'RFID-GH-72310', '+91 87654 32109', '05 Aug 2029'],
  'Anil Mehta': ['AM', 'DRV-45601', 'GJ-0812-2027-3344', 'RFID-GH-45601', '+91 98200 11223', '25 Jan 2030'],
  'Prakash Singh': ['PS', 'DRV-31290', 'UP-1506-2026-7761', 'RFID-GH-31290', '+91 98370 65432', '30 Jun 2029'],
  'Mohan Lal': ['ML', 'DRV-58823', 'HR-2211-2030-5598', 'RFID-GH-58823', '+91 98100 55667', '14 Apr 2030'],
}
const shortId = (prefix: string) => `${prefix}-${Date.now().toString().slice(-7)}`
function readStore(key: string): Store { try { const s = JSON.parse(localStorage.getItem(key) ?? 'null'); return s?.version === 1 ? { ...emptyStore, ...s } : emptyStore } catch { return emptyStore } }
function controlDecoration(n: DesignNode | string, value: string): DesignNode | string {
  if (typeof n === 'string') return n === value ? '' : n
  if (n.tag === 'p' && nodeText(n) === value) return { ...n, children: [] }
  return { ...n, children: n.children.map(c => controlDecoration(c, value)) }
}
function downloadCsv(name: string, rows: string[][]) {
  const csv = '\uFEFF' + rows.map(r => r.map(v => '"' + (/^[=+@-]/.test(v) ? "'" : '') + v.replace(/"/g, '""') + '"').join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function AccessAnpr({ siteId }: { siteId: string }) {
  const location = useLocation(), navigate = useNavigate()
  const base = `/site/${siteId}/module/access`
  const path = location.pathname.slice(base.length).replace(/^\/+|\/+$/g, '') || 'dashboard'
  const route = path.startsWith('vehicles/detail/') ? 'vehicles/detail' : path.startsWith('drivers/detail/') ? 'drivers/detail' : path.startsWith('transaction/') ? 'transaction' : path
  const plant = PLANTS.find(p => p.id === siteId)
  const storageKey = `safeact:anpr:v1:${siteId}`
  const [store, setStore] = useState<Store>(() => readStore(storageKey))
  const { session, can, isAdmin, signOut } = useSession()
  const role = isAdmin(siteId) ? 'Admin' : 'User'
  const [trees, setTrees] = useState<DesignNode[]>([]), [error, setError] = useState(''), [retry, setRetry] = useState(0)
  const [fields, setFields] = useState<Record<string, string>>({}), [query, setQuery] = useState(''), [filters, setFilters] = useState<Record<string, string>>({})
  const [uploads, setUploads] = useState<Record<string, string>>({}), [uploadTarget, setUploadTarget] = useState('')
  const [selectedDriver, setSelectedDriver] = useState(''), [picker, setPicker] = useState(false), [confirmation, setConfirmation] = useState(false)
  const [manual, setManual] = useState(false), [modal, setModal] = useState(''), [toast, setToast] = useState('')
  const [modalTree, setModalTree] = useState<DesignNode | null>(null)
  const [selected, setSelected] = useState(''), [capturePreview, setCapturePreview] = useState(''), [zoomCamera, setZoomCamera] = useState<DesignNode | null>(null)
  const [editMode, setEditMode] = useState(false), [clock, setClock] = useState(new Date())
  const [designWidth, setDesignWidth] = useState(1700), [navIcons, setNavIcons] = useState<Record<string, string>>({})
  const fileInput = useRef<HTMLInputElement>(null), contentRef = useRef<HTMLDivElement>(null), dialogRef = useRef<HTMLDialogElement>(null)
  const screen = SCREENS[route]
  const scale = Math.min(1, designWidth / (route === 'login' ? 1920 : 1700))
  const go = (target: string) => navigate(`${base}/${target}`)
  const notify = (message: string) => setToast(message)
  const log = (action: string, category = 'User Activity', reference = selected || plant?.city || siteId, status = 'Success') => setStore(s => ({ ...s, audit: [{ id: shortId('LOG'), date: new Date().toISOString(), action, category, reference, status }, ...s.audit].slice(0, 500) }))
  useEffect(() => { setFields({}); setUploads({}); setSelectedDriver(''); setConfirmation(false); setSelected(''); setCapturePreview('') }, [storageKey])
  useEffect(() => { if (role !== 'Admin') return; try { localStorage.setItem(storageKey, JSON.stringify(store)) } catch { notify('Browser storage is full. Changes remain available in this session.') } }, [storageKey, store, role])
  useEffect(() => { const id = setInterval(() => setClock(new Date()), 1000); return () => clearInterval(id) }, [])
  useEffect(() => {
    const el = contentRef.current; if (!el) return
    const observer = new ResizeObserver(() => setDesignWidth(el.clientWidth)); observer.observe(el)
    fetch('/anpr/design/navigation.json').then(r => r.json()).then((items: { label: string; src: string }[]) => setNavIcons(Object.fromEntries(items.filter(i => i.src).map(i => [i.label, i.src])))).catch(() => {})
    return () => observer.disconnect()
  }, [])
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(''), 5500); return () => clearTimeout(id) }, [toast])
  useEffect(() => { return () => { if (capturePreview) URL.revokeObjectURL(capturePreview) } }, [capturePreview])
  useEffect(() => {
    setQuery(''); setFilters({}); setEditMode(false); setPicker(false); setConfirmation(false); contentRef.current?.scrollTo(0, 0)
  }, [route])
  useEffect(() => {
    let active = true; setTrees([]); setError('')
    const ids = route === 'inbound/review' ? ['38:1087', '38:1169', '38:1423', '38:1610'] : route === 'outbound/documents' ? [selectedDriver ? '1:4324' : picker ? '1:3858' : '1:3435'] : screen ? [screen.id] : []
    Promise.all(ids.map(loadDesign)).then(result => { if (active) setTrees(result) }).catch(e => { if (active) setError(String(e.message)) })
    return () => { active = false }
  }, [route, screen, picker, selectedDriver, retry])
  useEffect(() => { if (modal) dialogRef.current?.showModal(); else dialogRef.current?.close() }, [modal])
  useEffect(() => {
    let active = true; setModalTree(null)
    const target: Record<string, [string, string]> = { 'Vehicle Entry Authorized': ['1:10187', '1:10343'], 'Vehicle Exit Authorized': ['1:10399', '1:10553'], 'Vehicle Registered': ['1:6961', '1:7117'], 'Driver Registered': ['1:11468', '1:11624'] }
    const match = target[modal]
    if (match) loadDesign(match[0]).then(tree => { if (active) setModalTree(findNode(tree, n => n.id === match[1]) ?? null) }).catch(() => {})
    return () => { active = false }
  }, [modal])

  const denied = role === 'User' && !(route === 'dashboard' && can(siteId, 'anpr.analytics.view') || route.startsWith('reports') && can(siteId, 'reports.view'))
  const writable = role === 'Admin'
  const hasField = (label: string) => Object.entries(fields).find(([k]) => k.toLowerCase().includes(label.toLowerCase()))?.[1] ?? ''
  const numeric = (v: string, fallback: number) => { const n = Number(v.replace(/[^\d.-]/g, '')); return v && Number.isFinite(n) ? n : fallback }
  const gross = numeric(hasField('GROSS WEIGHT'), 45268), tare = numeric(hasField('TARE WEIGHT'), 20000), declared = numeric(hasField('DECLARED WEIGHT'), 20000)
  const weightValues: Record<string, number> = { 'GROSS WEIGHT': gross, 'TARE WEIGHT': tare, 'NET WEIGHT': Math.max(0, gross - tare), 'DECLARED WEIGHT': declared, 'EXCESS WEIGHT': Math.max(0, gross - tare - declared) }
  const valueOf = (n: DesignNode) => fields[n.label || n.id || ''] ?? (placeholder.test(n.value || '') ? '' : n.value || '')
  const upload = (target: string) => { if (!writable) return; setUploadTarget(target); if (fileInput.current) { fileInput.current.value = ''; fileInput.current.click() } }
  const fieldOptions = (label: string, initial: string) => {
    const l = label.toLowerCase()
    if (initial === 'All Roles' || /^role\b/.test(l)) return ['Admin', 'User']
    if (/status|availability/.test(l) || initial === 'All Statuses') return ['Active', 'Inactive', 'Inside', 'Exited', 'Blocked', 'Overstay', 'Available', 'On Trip', 'Unavailable']
    if (/docs|document/.test(l) || initial === 'All Docs') return ['Valid', 'Expiring', 'Expired']
    if (/fuel/.test(l)) return ['Diesel', 'Petrol', 'Electric', 'CNG', 'Hybrid']
    if (/blood/.test(l)) return ['A+', 'A−', 'B+', 'B−', 'O+', 'O−', 'AB+', 'AB−']
    if (/vehicle.*type|types/.test(l) || initial === 'All Types') return ['Heavy Truck', 'Dumper Truck', 'Fuel Tanker', 'Cargo Carrier', 'Flatbed Trailer', 'Container Loader', 'Heavy Tipper', 'Utility Pickup']
    if (/reason/.test(l)) return ['Document Fraud', 'Security Issue', 'Repeated Entry Issue', 'Court Order / Legal Hold']
    if (/blacklist type/.test(l)) return ['Permanent', 'Temporary (90 days)', 'Under Investigation']
    if (/gate/.test(l)) return ['Gate-01', 'Gate-02', 'Gate-03', 'Gate-04', 'All Gates']
    if (/unit/.test(l)) return ['kg', 'MT']
    return [initial, 'Active', 'Inactive'].filter(Boolean)
  }

  function exportCurrent() {
    if (!writable) { notify('Export is available to the plant admin.'); return }
    const rows: string[][] = [['Plant', plant?.name ?? siteId], ['View', screen?.title ?? route]]
    for (const tree of trees) {
      const visit = (n: DesignNode) => { if (n.row) rows.push(n.children.map(nodeText)); else n.children.forEach(c => { if (typeof c !== 'string') visit(c) }) }; visit(tree)
    }
    if (route === 'audit') store.audit.forEach(e => rows.push([e.date, e.category, e.action, e.reference, e.status]))
    downloadCsv(`gatetrack-${siteId}-${route.replaceAll('/', '-')}.csv`, rows); log('Exported ' + route, 'Export'); notify('CSV exported.')
  }

  function saveEntity(kind: 'vehicles' | 'drivers') {
    const name = kind === 'vehicles' ? hasField('Plate Number') : hasField('Full Name')
    const detail = kind === 'vehicles' ? hasField('Owner Name') : hasField('Mobile Number')
    const required = kind === 'vehicles' ? ['Plate Number', 'Vehicle Type', 'Owner Name', 'Registration Number'] : ['Full Name', 'Mobile Number', 'Driving Licence Number', 'Licence Validity Date']
    if (required.some(label => !hasField(label).trim())) { notify('Complete all required fields before saving.'); return }
    if (kind === 'vehicles' && !/^[A-Z]{2}\s?\d{1,2}\s?[A-Z]{1,3}\s?\d{1,4}$/i.test(name)) { notify('Enter a valid Indian registration number, for example MH 12 AB 1234.'); return }
    const requiredDocs = kind === 'vehicles' ? ['RC Book', 'PUC', 'Insurance'] : ['Aadhar', 'Driving Licence Document']
    if (requiredDocs.some(d => !Object.keys(uploads).some(k => k.startsWith(route + ':') && k.includes(d)))) { notify('Upload all documents marked REQ before saving.'); return }
    const row: RecordRow = { id: shortId(kind === 'vehicles' ? 'VEH' : 'DRV'), name, detail, status: 'Active' }
    setStore(s => ({ ...s, [kind]: [...s[kind], row] })); log('Registered ' + (kind === 'vehicles' ? 'vehicle' : 'driver'), kind === 'vehicles' ? 'Vehicle Added' : 'Driver Added', name)
    setSelected(row.id); setModal(kind === 'vehicles' ? 'Vehicle Registered' : 'Driver Registered')
  }

  function act(label: string, n?: DesignNode, parent?: DesignNode) {
    const a = clean(label), context = parent ? nodeText(parent) : ''
    if (!writable && !/Daily Summary|Monthly Summary|Yearly Summary|View|Review/.test(a)) { notify('This view is read-only.'); return }
    if (modal) {
      if (/START NEW/.test(a)) { setModal(''); setFields({}); setUploads({}); setSelectedDriver(''); setSelected(''); go(out ? 'outbound/capture' : 'inbound/capture'); return }
      if (/Back to List|Add Another|Dashboard|View Transaction/.test(a)) { const target = a === 'Dashboard' ? 'dashboard' : a === 'View Transaction' ? 'transaction' : /Vehicle Registered/.test(modal) ? a === 'Add Another' ? 'vehicles/new' : 'vehicles' : a === 'Add Another' ? 'drivers/new' : 'drivers'; setModal(''); setFields({}); go(target); return }
    }
    if (route === 'outbound/documents' && picker) {
      const driver = ['Rajesh Kumar', 'Suresh Yadav', 'Anil Mehta', 'Prakash Singh', 'Mohan Lal'].find(d => a.includes(d))
      if (driver) { setSelectedDriver(driver); setPicker(false); setQuery(''); log('Driver selected', 'Document Verification', driver); return }
    }
    if (/^Capture Plate$/.test(a)) { if (store.blacklist.some(b => b.name === selected && b.status === 'Active')) { notify('Vehicle is blacklisted. Capture cannot be approved.'); return } log('Plate captured (demo)', 'Document Verification'); go(route.startsWith('outbound') ? 'outbound/captured' : 'inbound/captured'); return }
    if (a === 'Retake') { setCapturePreview(''); go(route.startsWith('outbound') ? 'outbound/capture' : 'inbound/capture'); return }
    if (a === 'Upload' || /Click to upload/.test(a)) { upload(`${route}:${clean(context.replace(/Upload/g, '')) || n?.id}`); return }
    if (/CONFIRM PLATE/.test(a)) { go(route.startsWith('outbound') ? 'outbound/documents' : 'inbound/verify'); return }
    if (/APPROVE.*PROCEED TO WEIGHBRIDGE/.test(a)) { log('Identity and documents reviewed', 'Document Verification'); go('inbound/material'); return }
    if (/MATERIAL VERIFIED/.test(a)) { go('inbound/review'); return }
    if (/PROCEED TO WEIGHBRIDGE/.test(a)) {
      if (!selectedDriver) { notify('Select a driver before continuing.'); return }
      const requiredDocs = ['Vehicle RC', 'Vehicle Insurance', 'PUC Certificate', 'Delivery Challan', 'Weighbridge Slip', 'Gate Pass']
      if (requiredDocs.some(d => !Object.keys(uploads).some(k => k.startsWith('outbound/documents:') && k.includes(d)))) { notify('Upload all six required documents before continuing.'); return }
      go('outbound/weight'); return
    }
    if (/PROCEED TO MATCH TRANSACTION/.test(a)) { if (gross <= 0 || tare < 0 || gross < tare) { notify('Gross weight must be positive and at least the tare weight.'); return } log('Weight details recorded', 'Outbound'); go('outbound/match'); return }
    if (/PROCEED TO FINAL REVIEW/.test(a)) { go('outbound/review'); return }
    if (/CONFIRM ENTRY|CONFIRM EXIT/.test(a)) {
      if (!confirmation) { notify('Confirm that you have reviewed the information before authorizing.'); return }
      const outbound = route.startsWith('outbound'); const row = { id: shortId('GT'), name: selected || 'RJ 14 CV 0002', detail: outbound ? 'Vehicle Exit Authorized' : 'Vehicle Entry Authorized', status: outbound ? 'Exited' : 'Inside' }
      setStore(s => ({ ...s, transactions: [...s.transactions, row] })); log(outbound ? 'Exit authorized (demo)' : 'Entry authorized (demo)', outbound ? 'Outbound' : 'Inbound', row.id); setSelected(row.id); setToast(''); setModal(row.detail); return
    }
    if (/GET LIVE WEIGHBRIDGE/.test(a)) { notify('No weighbridge is connected. The design’s sample reading is displayed.'); return }
    if (/Flag|Hold|Deny|Report Incident|Revoke Gate Access/.test(a)) { setModal(a); return }
    if (/Save Vehicle/.test(a)) { saveEntity('vehicles'); return }
    if (/Register Driver/.test(a)) { saveEntity('drivers'); return }
    if (/Add Vehicle|Add Driver/.test(a)) { setFields({}); go(route.startsWith('vehicles') ? 'vehicles/new' : 'drivers/new'); return }
    if (a === 'Add User') { setModal('Add New User'); return }
    if (a === 'Add Blacklisted Vehicle') { setModal(a); return }
    if (/Deactivate|Reactivate/.test(a)) { const id = parent?.id ?? context; setStore(s => ({ ...s, inactive: s.inactive.includes(id) ? s.inactive.filter(x => x !== id) : [...s.inactive, id] })); log(a + ' blacklist entry', 'Security Action', context); return }
    if (/Export/.test(a)) { exportCurrent(); return }
    if (a === 'Refresh') { setRetry(x => x + 1); notify('Demo view refreshed.'); return }
    if (/Daily Summary|Monthly Summary|Yearly Summary/.test(a)) { go(a.startsWith('Monthly') ? 'reports/monthly' : a.startsWith('Yearly') ? 'reports/yearly' : 'reports'); return }
    if (/Exit|Process Exit/.test(a)) { setSelected(context.match(/[A-Z]{2}\s?\d{1,2}\s?[A-Z]{1,3}\s?\d{1,4}/)?.[0] ?? 'RJ 14 CV 0002'); setSelectedDriver(''); setUploads({}); go('outbound/capture'); return }
    if (/View Transaction|View Full|Review|View all|Back to Records/.test(a)) { go(a === 'View all' ? 'vehicles' : 'transaction'); return }
    if (/Edit Profile|Edit Vehicle|^Edit$/.test(a)) { setEditMode(true); notify('Profile editing enabled.'); return }
    if (a === 'View') { setSelected(context.match(/[A-Z]{2}\s?\d{1,2}\s?[A-Z]{1,3}\s?\d{1,4}/)?.[0] ?? context); go(route.startsWith('drivers') ? 'drivers/detail' : 'vehicles/detail'); return }
    if (/AUTHORIZE.*SIGN IN/.test(a)) { navigate('/login'); return }
    if (/Back|Cancel/.test(a)) { const target = route.startsWith('inbound') ? route.endsWith('material') ? 'inbound/verify' : route.endsWith('review') ? 'inbound/material' : 'inbound/capture' : route.startsWith('outbound') ? route.endsWith('review') ? 'outbound/match' : route.endsWith('match') ? 'outbound/weight' : route.endsWith('weight') ? 'outbound/documents' : 'outbound/capture' : route.split('/')[0]; go(target); return }
    if (!a) { setModal(route === 'users' ? 'Edit User' : 'Record Details'); return }
    setModal(a)
  }

  function renderNode(n: DesignNode | string, parent?: DesignNode, override?: CSSProperties, key?: string | number): ReactNode {
    if (typeof n === 'string') {
      if (/Authorized/.test(modal) && n === 'GT-2026-00481' && selected) return selected
      if (route === 'outbound/documents' && /^(0 \/ 15 Uploaded|0\/15)$/.test(n)) return n.includes('Uploaded') ? `${Object.keys(uploads).filter(k => k.startsWith(route + ':')).length} / 15 Uploaded` : `${Object.keys(uploads).filter(k => k.startsWith(route + ':')).length}/15`
      if (route === 'users' && /^(Security Guard|Gate Operator|Weighbridge Operator|Viewer|Supervisor)$/.test(n)) return 'User'
      if (selectedDriver && route === 'outbound/documents') {
        if (n === 'Suresh Yadav') return selectedDriver
        const index = driverRecords['Suresh Yadav'].indexOf(n.trim()); if (index >= 0) return driverRecords[selectedDriver]?.[index] ?? n
      }
      if (selected && /detail/.test(route) && n === 'MH 12 AB 1234' && /^[A-Z]{2}/.test(selected)) return selected
      if (route.startsWith('outbound') && /25,268/.test(n) && parent?.id?.startsWith('59:')) return n
      return n
    }
    const text = nodeText(n), label = n.label || n.id || 'Value', name = n.name || ''
    const style = { ...n.style, ...override }
    const cls = `anpr-node ${n.className || ''}`
    const nodeKey = key ?? n.id
    const common = { className: cls, style, 'data-node-id': n.id, 'data-design-name': n.name }
    if (['svg', 'path', 'rect', 'circle', 'line', 'polyline', 'polygon', 'ellipse', 'g'].includes(n.tag)) return createElement(n.tag, { key: nodeKey, ...common, ...n.attributes, 'aria-hidden': true }, n.children.map((c, i) => renderNode(c, n, undefined, i)))
    if (route === 'outbound/weight' && n.tag === 'p' && parent?.name === 'SummaryRow' && /^\d/.test(text)) {
      const metric = Object.keys(weightValues).find(k => nodeText(parent).toUpperCase().startsWith(k))
      if (metric) return <p key={nodeKey} {...common}>{weightValues[metric].toLocaleString('en-IN')} kg</p>
    }
    if (n.tag === 'img') return <img key={nodeKey} {...common} src={n.src} alt={n.alt ?? ''} loading="lazy" />
    if (n.control === 'checkbox') return <button key={nodeKey} {...common} type="button" role="checkbox" aria-label={route.includes('weight') ? 'Enable manual weight entry' : 'Confirm information is reviewed and accurate'} aria-checked={route.includes('weight') ? manual : confirmation} onClick={() => route.includes('weight') ? setManual(x => !x) : setConfirmation(x => !x)}>{(route.includes('weight') ? manual : confirmation) ? '✓' : ''}</button>
    if (n.control) {
      const isSearch = /search/i.test(n.value || ''), isPassword = /password/i.test(label)
      const metric = route === 'outbound/weight' ? Object.keys(weightValues).find(k => label.trim().replace(/\s*\*$/, '') === k) : undefined
      const isSelect = n.control === 'select', val = isSearch ? query : metric ? weightValues[metric].toLocaleString('en-IN') : valueOf(n)
      const readOnly = !writable || (!editMode && /detail/.test(route)) || (route.endsWith('weight') && (/NET WEIGHT|EXCESS WEIGHT/.test(label) || /GROSS WEIGHT|TARE WEIGHT/.test(label) && !manual))
      return <div key={nodeKey} {...common}>
        {isSelect ? <select className="anpr-native-input" aria-label={label} value={filters[n.id || label] ?? val} disabled={!writable && !route.startsWith('reports')} onChange={e => { setFilters(s => ({ ...s, [n.id || label]: e.target.value })); setFields(s => ({ ...s, [label]: e.target.value })) }}><option value={placeholder.test(n.value || '') ? '' : n.value}>{n.value || 'Select'}</option>{fieldOptions(label, n.value || '').filter(v => v !== n.value).map(v => <option key={v}>{v}</option>)}</select>
          : createElement(n.control === 'textarea' ? 'textarea' : 'input', {
            className: 'anpr-native-input', 'aria-label': label, type: isPassword ? 'password' : /date of|registration date|validity date/i.test(label) ? 'date' : /email/i.test(label) ? 'email' : 'text',
            value: val, placeholder: placeholder.test(n.value || '') ? n.value : undefined, readOnly: readOnly && !isSearch,
            onFocus: () => { if (route === 'outbound/documents' && isSearch && !selectedDriver) setPicker(true) },
            onClick: () => { if (route === 'outbound/documents' && isSearch) { setSelectedDriver(''); setPicker(true) } },
            onChange: (e: { target: { value: string } }) => isSearch ? setQuery(e.target.value) : setFields(s => ({ ...s, [label]: e.target.value })),
          })}
        {n.children.map(c => controlDecoration(c, n.value || '')).map((c, i) => renderNode(c, n, undefined, 'decoration-' + i))}
      </div>
    }
    if (n.tableBody) {
      const rows = n.children.filter((c): c is DesignNode => typeof c !== 'string')
      const filtered = rows.filter(row => { const t = nodeText(row).toLowerCase(); return (!query || t.includes(query.toLowerCase())) && Object.values(filters).every(f => !f || /^all/i.test(f) || t.includes(f.toLowerCase())) })
      return <div key={nodeKey} {...common} role="rowgroup">{filtered.length ? filtered.map((row, i) => renderNode(row, n, { top: rows[i]?.geometry?.top ?? i * (row.geometry?.height || 65) }, row.id)) : <div className="anpr-no-results">No records match these filters.</div>}</div>
    }
    if (n.row) return <div key={nodeKey} {...common} role="row">{n.children.map((c, i) => renderNode(c, n, undefined, i))}</div>
    if (n.action !== undefined) {
      const context = parent ? nodeText(parent) : text
      const uploaded = Object.entries(uploads).find(([k]) => k === `${route}:${clean(context.replace(/Upload/g, '')) || n.id}`)
      const inactive = parent?.id && store.inactive.includes(parent.id)
      const show = uploaded ? '✓ ' + uploaded[1] : inactive && /Deactivate/.test(text) ? 'Reactivate' : text
      return <button key={nodeKey} {...common} type="button" aria-label={text || (route === 'users' ? 'Edit user' : 'Open details')} disabled={!writable && !/^View|Review|.*Summary/.test(text)} onClick={() => act(text, n, parent)}>{uploaded || inactive && /Deactivate/.test(text) ? <span className="anpr-button-replacement">{show}</span> : n.children.map((c, i) => renderNode(c, n, undefined, i))}</button>
    }
    if (route === 'outbound/documents' && picker && !parent?.action && n.tag === 'p' && /^(Rajesh Kumar|Suresh Yadav|Anil Mehta|Prakash Singh|Mohan Lal)$/.test(text)) return <button key={nodeKey} {...common} type="button" onClick={() => { setSelectedDriver(text); setPicker(false); setQuery(''); log('Driver selected', 'Document Verification', text) }}>{text}</button>
    const clickCamera = route === 'cameras' && name.includes('bg-') && /CAM-\d+/.test(text) && text.length < 250 && text.length > 60
    if (clickCamera) return <button key={nodeKey} {...common} type="button" aria-label={`Expand ${text.slice(0, 70)}`} onClick={() => setZoomCamera(n)}>{n.children.map((c, i) => renderNode(c, n, undefined, i))}</button>
    return createElement(n.tag === 'p' ? 'p' : 'div', { key: nodeKey, ...common, ...(n.tag === 'p' && /Overview|Visit History|Drivers|Security|Audit/.test(text) && route === 'vehicles/detail' ? { onClick: () => setModal(text), role: 'button', tabIndex: 0, onKeyDown: (e: { key: string }) => { if (e.key === 'Enter') setModal(text) } } : {}) }, n.children.map((c, i) => renderNode(c, n, undefined, i)))
  }

  function addModalRecord(form: HTMLFormElement) {
    const data = Object.fromEntries(new FormData(form).entries()) as Record<string, string>
    if (modal === 'Add New User') {
      const row: RecordRow = { id: shortId('USR'), name: data.name, detail: data.email, status: 'Active', role: data.role === 'Admin' ? 'Admin' : 'User' }
      setStore(s => ({ ...s, users: [...s.users, row], grants: data.role === 'User' ? [...s.grants, { plant: data.plant, analytics: data.analytics === 'on', reports: data.reports === 'on' }] : s.grants })); log('Local user profile created (demo)', 'User Activity', row.name); setModal('New User Added'); return
    }
    if (modal === 'Add Blacklisted Vehicle') { setStore(s => ({ ...s, blacklist: [...s.blacklist, { id: shortId('BL'), name: data.plate.toUpperCase(), detail: data.reason + ' · ' + data.remarks, status: 'Active' }] })); log('Vehicle blacklisted', 'Security Action', data.plate); setModal(''); notify('Blacklist entry added.'); return }
    log(modal, /Deny|Blacklist|Revoke/.test(modal) ? 'Security Action' : 'Review', data.note || selected, /Deny/.test(modal) ? 'Denied' : 'Pending'); setModal(''); notify('Decision recorded in this plant’s audit log.'); if (/Deny Entry/.test(modal)) go('inbound/capture')
  }

  function renderExtraRows() {
    if (!writable) return null
    const rows = route === 'vehicles' ? store.vehicles : route === 'drivers' ? store.drivers : route === 'users' ? store.users : route === 'security' ? store.blacklist : route === 'dashboard' ? store.transactions : []
    if (!rows.length && !(route === 'audit' && store.audit.length)) return null
    return <section className="anpr-local-records"><h3>{route === 'audit' ? 'Latest plant activity' : 'New records'}</h3><div className="anpr-table-wrap"><table><thead><tr><th>Reference</th><th>Name / Action</th><th>Details</th><th>Status</th><th>Action</th></tr></thead><tbody>{route === 'audit' ? store.audit.filter(r => !query || JSON.stringify(r).toLowerCase().includes(query.toLowerCase())).map(r => <tr key={r.id}><td>{r.id}</td><td>{r.action}</td><td>{r.reference} · {new Date(r.date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</td><td>{r.status}</td><td><button onClick={() => { setSelected(r.reference); setModal('Audit Details') }}>Details</button></td></tr>) : rows.filter(r => !query || JSON.stringify(r).toLowerCase().includes(query.toLowerCase())).map(r => <tr key={r.id}><td>{r.id}</td><td>{r.name}</td><td>{r.detail}</td><td>{r.role ?? r.status}</td><td><button onClick={() => { setSelected(r.name); route === 'vehicles' || route === 'drivers' ? go(route + '/detail') : setModal('Record Details') }}>View</button>{writable && route === 'security' && <button onClick={() => { setStore(s => ({ ...s, blacklist: s.blacklist.map(b => b.id === r.id ? { ...b, status: b.status === 'Active' ? 'Inactive' : 'Active' } : b) })); log('Blacklist status changed', 'Security Action', r.name) }}>Toggle status</button>}</td></tr>)}</tbody></table></div></section>
  }

  function settings() {
    return <section className="anpr-settings"><h1>Settings</h1><p>Access & ANPR · {plant?.name}</p><div className="anpr-settings-grid"><article><h3>Frontend preview</h3><p>Camera, ANPR, weighbridge, and account data are demonstrations. No physical gate is controlled.</p><p>Current account: {session?.name} · {role}</p><p>Permissions come from the shared SafeAct session.</p></article><article><h3>Shared plant access</h3><Link to={`/site/${siteId}/access`}>Manage recipient-specific grants and revocation</Link><h4>Previous ANPR preview records</h4>{store.grants.length ? store.grants.map((g, i) => <div className="anpr-grant" key={i}><strong>{g.plant}</strong><span>{g.analytics ? 'Analytics ' : ''}{g.reports ? 'Reports' : ''}</span></div>) : <p>No previous preview records.</p>}<p>Previous preview records are preserved as history. They do not grant account access; create grants in plant administration.</p></article><article><h3>Integration status</h3><p>ANPR recognition: Demo</p><p>Camera streams: Demo</p><p>Weighbridge: Not connected</p><p>Authentication and server permission enforcement: Not connected</p></article></div></section>
  }

  if (!plant) return <div className="anpr anpr-message"><h1>Plant not found</h1><Link to="/">Return to SafeAct</Link></div>
  const isFlow = route.startsWith('inbound') || route.startsWith('outbound'), out = route.startsWith('outbound')
  const currentStep = route.endsWith('review') ? out ? 4 : 3 : route.endsWith('match') ? 3 : route.endsWith('weight') || route.endsWith('material') ? 2 : route.endsWith('verify') || route.endsWith('documents') ? 1 : 0
  const activeNav = NAV.find(([p]) => route.startsWith(p.split('/')[0]))?.[0] ?? 'dashboard'
  return <div className="anpr">
    <input ref={fileInput} hidden type="file" accept={/capture/.test(route) ? 'image/png,image/jpeg,image/webp' : '.pdf,.png,.jpg,.jpeg,.webp'} onChange={e => {
      const file = e.target.files?.[0]; if (!file) return
      if (file.size > 20 * 1024 * 1024) { notify('Choose a file smaller than 20 MB.'); return }
      if (!/\.(pdf|png|jpe?g|webp)$/i.test(file.name) || /capture/.test(route) && !file.type.startsWith('image/')) { notify('Choose a supported image or PDF.'); return }
      setUploads(s => ({ ...s, [uploadTarget]: file.name })); log('Document attached (local session)', 'Document Verification', file.name)
      if (/capture/.test(route)) { setCapturePreview(URL.createObjectURL(file)); go(out ? 'outbound/captured' : 'inbound/captured') } else notify(file.name + ' attached.')
    }} />
    {route !== 'login' && <aside className="anpr-sidebar"><div className="anpr-brand"><strong>GateTrack</strong><span>SECURE ACCESS CONTROL</span></div><nav aria-label="ANPR navigation">{NAV.filter(([p]) => role === 'Admin' || p === 'dashboard' && can(siteId, 'anpr.analytics.view') || p === 'reports' && can(siteId, 'reports.view')).map(([p, label, icon], i) => <div key={p}>{writable && i === 1 && <div className="anpr-nav-group">⇄ <span>Gate Operations</span><span>⌄</span></div>}<NavLink to={`${base}/${p}`} aria-current={activeNav === p ? 'page' : undefined} className={`anpr-nav-link ${i === 1 || i === 2 ? 'anpr-subnav' : ''} ${activeNav === p ? 'is-active' : ''}`}><span aria-hidden="true">{navIcons[label] ? <img src={navIcons[label]} alt="" /> : icon}</span>{label}</NavLink></div>)}</nav><div className="anpr-sidebar-bottom"><Link to={`/site/${siteId}`}>← SafeAct · {plant.city}</Link><button onClick={() => { setFields({}); signOut() }}>Sign Out</button><span><i /> DEMO MODE</span></div></aside>}
    <div className={route === 'login' ? 'anpr-login' : 'anpr-workspace'}>
      {route !== 'login' && <header className="anpr-header"><div><small>{role === 'User' ? 'Shared plant insights' : 'Admin Dashboard'} · {plant.city}</small><strong>{role === 'User' ? route.startsWith('reports') ? 'Shared ANPR reports' : 'Shared ANPR analytics' : screen?.title ?? 'Settings'}</strong></div><label className="anpr-header-search"><span aria-hidden="true">⌕</span><input aria-label="Search current records" placeholder="Search transactions..." value={query} onChange={e => setQuery(e.target.value)} /></label><span className="anpr-gate">GATE-04 (NORTH ENTRY)</span><div className="anpr-account"><strong>{session?.name}</strong><small>{role}</small></div><img className="anpr-avatar" src="/anpr/assets/33c4bfc5-8a1e-4fd7-b23b-8d2031d10aad.png" alt="Operator profile" /></header>}
      <main ref={contentRef} className="anpr-main" aria-label="Access & ANPR workspace">
        {denied ? <section className="anpr-message"><h1>Access not granted</h1><p>This plant’s admin has not shared this page with your user role.</p><p>Shared access is read-only and limited to the analytics and reports explicitly granted.</p><button onClick={() => { navigate('/') }}>Return to SafeAct home</button></section> : route === 'settings' ? settings() : !screen ? <section className="anpr-message"><h1>Page not found</h1><button onClick={() => go('dashboard')}>Return to dashboard</button></section> : error ? <section className="anpr-message" role="alert"><h1>Unable to load this screen</h1><p>{error}</p><button onClick={() => setRetry(x => x + 1)}>Retry</button></section> : !trees.length ? <div className="anpr-loading" role="status">Loading Access & ANPR…</div> : <>
          {role === 'User' && <div className="anpr-readonly">{plant.city} · Shared access · Read-only</div>}
          {renderExtraRows()}
          <div className="anpr-design-canvas" style={{ width: scale < 1 ? route === 'login' ? 1920 : 1700 : '100%', zoom: scale } as CSSProperties}>
          {role === 'User' && route === 'dashboard' ? <div className="anpr-shared-dashboard">{['1:653', '1:681'].map(id => { const node = findNode(trees[0], n => n.id === id); return node ? renderNode(node) : null })}</div> : route === 'inbound/review' ? <div className="anpr-review"><FlowSteps steps={FLOW_IN} current={3} />{trees.map(t => <section key={t.id} className="anpr-review-section" style={{ height: t.geometry?.height || ({ '38:1087': 331, '38:1169': 767, '38:1423': 702, '38:1610': 642 }[t.id || ''] ?? 500) }}>{renderNode({ ...t, className: 'anpr-section-root' })}</section>)}</div> : <>
            {capturePreview && /captured/.test(route) && <div className="anpr-upload-preview"><img src={capturePreview} alt="Uploaded plate evidence" /><span>Uploaded evidence · {Object.values(uploads).at(-1)}</span></div>}
            {renderNode(route === 'login' ? { ...trees[0], className: 'anpr-login-design' } : contentOf(trees[0], screen.content))}
          </>}
          {route === 'vehicles/detail' && editMode && <div className="anpr-footer-actions"><label>Vehicle plate<input aria-label="Edit vehicle plate" value={fields.editPlate ?? (selected || 'MH 12 AB 1234')} onChange={e => setFields(s => ({ ...s, editPlate: e.target.value }))} /></label><button className="anpr-primary" onClick={() => { setSelected(fields.editPlate || selected); log('Vehicle profile updated', 'Vehicle Added', fields.editPlate || selected); setEditMode(false); notify('Profile updated in this demo.') }}>Save changes</button></div>}
          </div>
        </>}
      </main>
      {route !== 'login' && <span className="anpr-demo-label" title="Frontend demonstration. Cameras, recognition and gate actions are not connected to production services.">Demo data · {clock.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour12: false })} IST</span>}
    </div>
    {toast && <div className="anpr-toast" role="status">{toast}<button aria-label="Dismiss notification" onClick={() => setToast('')}>×</button></div>}
    {zoomCamera && <div className="anpr-camera-overlay" role="dialog" aria-modal="true" aria-label="Expanded camera"><button autoFocus onClick={() => setZoomCamera(null)}>Close camera ×</button><div className="anpr-expanded-camera">{renderNode({ ...zoomCamera, className: 'anpr-camera-expanded-root' })}</div></div>}
    <dialog className={modalTree ? "anpr-dialog anpr-design-dialog" : "anpr-dialog"} ref={dialogRef} onCancel={() => setModal('')} onClose={() => setModal('')}>
      <button className="anpr-dialog-close" aria-label="Close dialog" onClick={() => setModal('')}>×</button>
      {/Registered|Authorized|New User Added/.test(modal) ? modalTree ? <div className="anpr-success-design">{renderNode(modalTree, undefined, { position: "relative", inset: "auto", width: "100%", translate: "none" })}</div> : <div className="anpr-success"><div className="anpr-success-check">✓</div><h2>{modal}</h2><p>{/Authorized/.test(modal) ? 'Transaction logged successfully in the frontend demo.' : 'The record has been saved successfully.'}</p><dl><dt>Reference ID</dt><dd>{selected}</dd><dt>Plant</dt><dd>{plant.city}</dd><dt>Status</dt><dd>Completed</dd></dl><div className="anpr-modal-actions"><button onClick={() => { setModal(''); go(/Vehicle Registered/.test(modal) ? 'vehicles' : /Driver/.test(modal) ? 'drivers' : 'users') }}>Back to List</button><button className="anpr-primary" onClick={() => { setModal(''); setFields({}); setUploads({}); setSelectedDriver(''); go(out ? 'outbound/capture' : 'inbound/capture') }}>{/Authorized/.test(modal) ? 'START NEW VEHICLE ' + (out ? 'EXIT' : 'ENTRY') : 'Done'}</button>{/Authorized/.test(modal) && <button onClick={() => { setModal(''); go('transaction') }}>View Transaction</button>}</div></div> : <form onSubmit={e => { e.preventDefault(); addModalRecord(e.currentTarget) }}><h2>{modal}</h2>{modal === 'Add New User' ? <><h3>Account Details</h3><div className="anpr-form-grid"><label>Full Name *<input required name="name" /></label><label>Email Address *<input required type="email" name="email" /></label><label>Mobile Number<input name="mobile" type="tel" /></label><label>Username<input name="username" autoComplete="off" /></label></div><h3>Role & Assignment</h3><div className="anpr-form-grid"><label>Role *<select name="role" required><option>User</option><option>Admin</option></select></label><label>Recipient Plant<select name="plant">{PLANTS.filter(p => p.id !== siteId).map(p => <option key={p.id} value={p.city}>{p.city}</option>)}</select></label></div><h3>Shared Page Access</h3><label className="anpr-check"><input type="checkbox" name="analytics" defaultChecked /> Analytics dashboard</label><label className="anpr-check"><input type="checkbox" name="reports" defaultChecked /> Reports</label><p>This form saves a local demo profile and requested access. Grant effective account permissions in SafeAct plant administration.</p></> : modal === 'Add Blacklisted Vehicle' ? <><label>Vehicle Plate Number *<input required name="plate" placeholder="e.g. MH 12 AB 1234" /></label><div className="anpr-form-grid"><label>Reason *<select required name="reason"><option>Document Fraud</option><option>Security Issue</option><option>Repeated Entry Issue</option><option>Court Order / Legal Hold</option></select></label><label>Blacklist Type<select name="type"><option>Permanent</option><option>Temporary (90 days)</option><option>Under Investigation</option></select></label></div><label>Remarks<textarea name="remarks" /></label></> : <><p>{selected || 'Review the selected record and enter the reason for this action.'}</p><label>Notes / Reason *<textarea name="note" required autoFocus /></label></>}<div className="anpr-modal-actions"><button type="button" onClick={() => setModal('')}>Cancel</button><button className="anpr-primary" type="submit">{modal === 'Add New User' ? 'Create User Account' : modal === 'Add Blacklisted Vehicle' ? 'Add to Blacklist' : 'Save decision'}</button></div></form>}
    </dialog>
    {isFlow && <span className="anpr-sr-only">Step {currentStep + 1} of {out ? 5 : 4}</span>}
  </div>
}

function FlowSteps({ steps, current }: { steps: string[]; current: number }) { return <ol className="anpr-flow-steps" aria-label="Workflow progress">{steps.map((s, i) => <li key={s} aria-current={i === current ? 'step' : undefined} className={i < current ? 'complete' : i === current ? 'current' : ''}><span>{i < current ? '✓' : i + 1}</span><b>{i + 1}. {s}</b>{i < steps.length - 1 && <i />}</li>)}</ol> }
