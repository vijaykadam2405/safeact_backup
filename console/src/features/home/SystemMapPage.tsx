import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ChevronRight, LayoutDashboard, Maximize, Minus, Plus, Power, Search, ShieldCheck, X } from 'lucide-react'
import { useSession } from '@/auth/SessionProvider'
import type { Permission } from '@/auth/types'
import { useCameraDataChanges, usePlants } from '@/hooks/data'
import { useAsync } from '@/hooks/useAsync'
import { cameraCompatibility, setAssignmentClass, setAssignmentDetections } from '@/domain/camera'
import { EVIDENCE } from '@/registry/fleet'
import { services } from '@/services'
import { loadConfiguration, PLANT_CONFIGURATION_CHANGED, PLANT_CONFIGURATION_PREFIX } from '@/state/plantConfiguration'
import { ConfigurationCart } from './ConfigurationCart'
import { WorkflowAdd, type AddTarget } from './WorkflowAdd'
import { buildAtlasGraph, modelIdOf, plantNodeId } from './atlasTopology'
import {
  CLUSTERS,
  STATUS_COLORS,
  type AtlasEdgeDef,
  type AtlasEdgeRuntime,
  type AtlasNodeDef,
  type AtlasNodeRuntime,
  type ClusterId,
} from './atlasData'
import './atlas.css'

const CLUSTER_DOCK_ORDER: ClusterId[] = [
  'plants',
  'cameras',
  'modules',
  'models',
  'checks',
  'dashboards',
  'reports',
  'appliances',
]
const CARD_WIDTH = 200
const CARD_HEIGHT = 58
const ADD_INSET = 13
const ATLAS_PERMISSIONS: Permission[] = [
  'plant.view', 'analytics.view', 'operations.manage', 'evidence.view',
  'discovery.review', 'registry.view', 'access.manage', 'reports.view', 'anpr.analytics.view',
]

function getNodeColor(n: AtlasNodeDef): string {
  if (n.detectionOn !== undefined) return STATUS_COLORS[n.detectionOn ? 'healthy' : 'offline']
  if (n.cluster === 'models' && n.status === 'offline') return STATUS_COLORS.offline
  if (n.cluster === 'plants' || n.cluster === 'cameras') {
    return STATUS_COLORS[n.status] || CLUSTERS.plants.color
  }
  return CLUSTERS[n.cluster].color
}

function cubicPoint(
  t: number,
  p0x: number,
  p0y: number,
  p1x: number,
  p1y: number,
  p2x: number,
  p2y: number,
  p3x: number,
  p3y: number,
) {
  const u = 1 - t
  const tt = t * t
  const uu = u * u
  const uuu = uu * u
  const ttt = tt * t
  return {
    x: uuu * p0x + 3 * uu * t * p1x + 3 * u * tt * p2x + ttt * p3x,
    y: uuu * p0y + 3 * uu * t * p1y + 3 * u * tt * p2y + ttt * p3y,
  }
}

interface CanvasEngineState {
  nodes: AtlasNodeRuntime[]
  nodeMap: Record<string, AtlasNodeRuntime>
  edges: AtlasEdgeRuntime[]
  activeClusterFilter: ClusterId | null
  selectedNodeId: string | null
  hoveredNodeId: string | null
  showFlows: boolean
  showLabels: boolean
  storyActive: boolean
  storyIndex: number
  cam: { x: number; y: number; zoom: number; tx: number; ty: number; tzoom: number }
  isPanning: boolean
  draggingNode: AtlasNodeRuntime | null
  pointerDownPos: { x: number; y: number }
  lastPointer: { x: number; y: number }
  hasDragged: boolean
  width: number
  height: number
  dpr: number
}

function createGraphRuntime(definitions: AtlasNodeDef[], connections: AtlasEdgeDef[]) {
  const nodes: AtlasNodeRuntime[] = definitions.map((n) => ({
    ...n,
    x: 0,
    y: 0,
    tx: n.position?.x ?? 0,
    ty: n.position?.y ?? 0,
  }))
  const nodeMap: Record<string, AtlasNodeRuntime> = {}
  nodes.forEach((n) => {
    nodeMap[n.id] = n
  })

  nodes.forEach((n) => {
    n.x = n.tx
    n.y = n.ty
  })

  const edges: AtlasEdgeRuntime[] = connections.map((e, idx) => ({
    ...e,
    id: idx,
    particles: [
      { t: Math.random(), speed: 0.0032 + Math.random() * 0.0022 },
      { t: (Math.random() + 0.5) % 1, speed: 0.0032 + Math.random() * 0.0022 },
    ],
  }))
  return { nodes, nodeMap, edges }
}

function createInitialEngineState(): CanvasEngineState {
  const width = typeof window !== 'undefined' ? window.innerWidth : 1280
  const height = typeof window !== 'undefined' ? window.innerHeight : 720
  const initialZoom = width < 768 ? 0.62 : 0.92

  return {
    nodes: [],
    nodeMap: {},
    edges: [],
    activeClusterFilter: null,
    selectedNodeId: null,
    hoveredNodeId: null,
    showFlows: true,
    showLabels: true,
    storyActive: false,
    storyIndex: 0,
    cam: { x: 0, y: 0, zoom: initialZoom, tx: 0, ty: 0, tzoom: initialZoom },
    isPanning: false,
    draggingNode: null,
    pointerDownPos: { x: 0, y: 0 },
    lastPointer: { x: 0, y: 0 },
    hasDragged: false,
    width,
    height,
    dpr: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1,
  }
}

export function SystemMapPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const mastheadRef = useRef<HTMLElement>(null)
  const dockRef = useRef<HTMLElement>(null)
  const canvasToggle = useRef<(node: AtlasNodeDef) => void>(() => {})
  const canvasAdd = useRef(new Map<string, AddTarget>())
  const searchInputRef = useRef<HTMLInputElement>(null)
  const engineRef = useRef<CanvasEngineState | null>(null)
  if (!engineRef.current) {
    engineRef.current = createInitialEngineState()
  }

  const [activeClusterFilter, setActiveClusterFilterState] = useState<ClusterId | null>(null)
  const [selectedNodeId, setSelectedNodeIdState] = useState<string | null>(null)
  const [showFlows, setShowFlowsState] = useState(true)
  const [showLabels, setShowLabelsState] = useState(true)
  const [storyActive, setStoryActiveState] = useState(false)
  const [storyIndex, setStoryIndexState] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [dashboardOpen, setDashboardOpen] = useState(false)
  const [savingDetection, setSavingDetection] = useState(false)
  const [detectionError, setDetectionError] = useState('')
  const pendingDetection = useRef(false)
  const [cart, setCart] = useState<{ siteId: string; cameraId?: string; modelId?: string; startCamera?: boolean }>()
  const [addTarget, setAddTarget] = useState<AddTarget>()
  const [saveNotice, setSaveNotice] = useState('')
  const [params, setParams] = useSearchParams()
  const { can, session } = useSession()
  const plants = usePlants()
  const accessKey = JSON.stringify(Object.fromEntries(plants.map(plant => [
    plant.id, ATLAS_PERMISSIONS.filter(permission => can(plant.id, permission)),
  ])))
  const access = useMemo(() => JSON.parse(accessKey) as Record<string, Permission[]>, [accessKey])
  const canView = useCallback((siteId: string, permission: Permission) => !!access[siteId]?.includes(permission), [access])
  const visiblePlants = useMemo(() => plants.filter(plant => canView(plant.id, 'plant.view')), [plants, canView])
  const operatorPlants = useMemo(() => visiblePlants.filter(plant => canView(plant.id, 'operations.manage')), [visiblePlants, canView])
  const siteKey = operatorPlants.map(plant => plant.id).join(',')
  const topology = useAsync(async () => {
    const siteIds = siteKey ? siteKey.split(',') : []
    const [definitions, inventories] = await Promise.all([
      siteIds.length ? services.models.listDefinitions() : [],
      Promise.all(siteIds.map(async siteId => {
        const [cameras, assignments, instances] = await Promise.all([
          services.cameras.list(siteId), services.cameras.listAssignments(siteId), services.models.listInstances(siteId),
        ])
        const ids = new Set(cameras.map(camera => camera.id))
        return [siteId, { cameras, assignments: assignments.filter(item => ids.has(item.cameraId)), instances, configuration: loadConfiguration(siteId) }] as const
      })),
    ])
    return { definitions, inventories: Object.fromEntries(inventories) }
  }, [siteKey])
  useCameraDataChanges(topology.reload)
  useEffect(() => {
    const reload = topology.reload
    const sync = (event: StorageEvent) => {
      if (event.key?.startsWith(PLANT_CONFIGURATION_PREFIX)) reload()
    }
    window.addEventListener(PLANT_CONFIGURATION_CHANGED, reload)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(PLANT_CONFIGURATION_CHANGED, reload)
      window.removeEventListener('storage', sync)
    }
  }, [topology.reload])
  const requestedPlant = params.get('plant')
  const scopedPlant = visiblePlants.find(plant => plant.id === requestedPlant)
  const siteId = scopedPlant?.id
  const inventory = siteId && canView(siteId, 'operations.manage') ? topology.data?.inventories[siteId] : undefined
  const requestedCamera = params.get('camera')
  const requestedInspect = params.get('inspect')
  const scopedCamera = inventory?.cameras.find(camera => camera.id === requestedCamera)
  const scopeNotice = requestedPlant && !scopedPlant ? 'That plant is unavailable to this account. Showing the fleet.'
    : requestedCamera && scopedPlant && (!canView(scopedPlant.id, 'operations.manage') || (inventory && !scopedCamera))
      ? 'That camera is unavailable. Showing the plant overview.'
      : ''
  const scopeKey = `${siteId ?? ''}:${scopedCamera?.id ?? ''}`
  const expandedModelId = selectedNodeId?.startsWith('model:') ? selectedNodeId.slice('model:'.length) : undefined
  const { nodes, edges, stories } = useMemo(() => buildAtlasGraph(
    visiblePlants, siteKey ? topology.data?.inventories ?? {} : {}, siteKey ? topology.data?.definitions ?? [] : [],
    siteId, scopedCamera?.id, canView, expandedModelId,
  ), [visiblePlants, siteKey, topology.data, siteId, scopedCamera?.id, canView, expandedModelId])
  const toggleDetection = useCallback(async (node: AtlasNodeDef) => {
    const { siteId, cameraId, modelId, classId } = node
    if (pendingDetection.current || !siteId || !cameraId || !modelId || node.detectionOn === undefined || !canView(siteId, 'operations.manage')) return
    const data = topology.data?.inventories[siteId]
    const camera = data?.cameras.find(item => item.id === cameraId)
    const model = topology.data?.definitions.find(item => item.id === modelId)
    if (!data || !camera || !model?.classes.length) return
    const nextOn = !node.detectionOn
    const fit = cameraCompatibility(camera, model)
    if (nextOn && !fit.ok) {
      setDetectionError(`${model.name}: ${fit.reasons.join(', ')}.`)
      return
    }
    const expected = data.assignments.filter(item => item.cameraId === cameraId)
    const next = expected.map(item => {
      if (modelIdOf(siteId, item.instanceId) !== modelId) return item
      return classId ? setAssignmentClass(item, classId, nextOn) : setAssignmentDetections(item, model, nextOn)
    })
    pendingDetection.current = true
    setSavingDetection(true)
    setDetectionError('')
    try {
      await services.cameras.replaceCameraAssignments(siteId, cameraId, expected, next)
      setSaveNotice(`${node.label} turned ${nextOn ? 'on' : 'off'} for ${camera.name}.`)
    } catch (reason) {
      setDetectionError(reason instanceof Error ? reason.message : 'Could not save this detection setting.')
      topology.reload()
    } finally {
      pendingDetection.current = false
      setSavingDetection(false)
    }
  }, [canView, topology.data, topology.reload])
  useEffect(() => { canvasToggle.current = node => void toggleDetection(node) }, [toggleDetection])
  const previousScope = useRef<string>()
  const previousInspect = useRef<string | null>()
  const storiesRef = useRef(stories)
  const graphNodes = useMemo(() => new Map(nodes.map(node => [node.id, node])), [nodes])

  // Adjacency lookup for dossier upstream/downstream lists
  const { adjOut, adjIn } = useMemo(() => {
    const out: Record<string, string[]> = {}
    const incoming: Record<string, string[]> = {}
    nodes.forEach((n) => {
      out[n.id] = []
      incoming[n.id] = []
    })
    edges.forEach((e) => {
      if (out[e.from]) out[e.from].push(e.to)
      if (incoming[e.to]) incoming[e.to].push(e.from)
    })
    return { adjOut: out, adjIn: incoming }
  }, [nodes, edges])

  const flyToNode = useCallback((nodeId: string) => {
    const eng = engineRef.current
    if (!eng) return
    const n = eng.nodeMap[nodeId]
    if (!n) return
    const targetZoom = Math.max(eng.cam.tzoom, 0.88)
    eng.cam.tzoom = targetZoom
    eng.cam.tx = -n.tx * targetZoom - (eng.width >= 920 ? 162 : 0)
    eng.cam.ty = -n.ty * targetZoom
  }, [])

  const selectNode = useCallback(
    (nodeId: string, shouldFly = true) => {
      const eng = engineRef.current
      if (!eng || !eng.nodeMap[nodeId]) return
      eng.selectedNodeId = nodeId
      setSelectedNodeIdState(nodeId)
      setDashboardOpen(false)
      if (shouldFly) {
        flyToNode(nodeId)
      }
    },
    [flyToNode],
  )

  const closeDossier = useCallback(() => {
    const eng = engineRef.current
    if (eng) eng.selectedNodeId = null
    setSelectedNodeIdState(null)
  }, [])

  useEffect(() => {
    if (!saveNotice) return
    const timer = window.setTimeout(() => setSaveNotice(''), 4500)
    return () => window.clearTimeout(timer)
  }, [saveNotice])

  const resetCamera = useCallback(() => {
    const eng = engineRef.current
    if (!eng) return
    if (eng.nodes.length) {
      const xs = eng.nodes.map(node => node.tx)
      const ys = eng.nodes.map(node => node.ty)
      const [left, right] = [Math.min(...xs), Math.max(...xs)]
      const [top, bottom] = [Math.min(...ys), Math.max(...ys)]
      const drawerWidth = eng.selectedNodeId && eng.width >= 920 ? 340 : 0
      const viewportWidth = Math.max(120, eng.width - drawerWidth - 44)
      const upper = Math.max(100, mastheadRef.current?.getBoundingClientRect().bottom ?? 120) + 12
      const lower = (dockRef.current?.getBoundingClientRect().top ?? eng.height - 90) - 12
      const viewportHeight = Math.max(110, lower - upper)
      const zoom = Math.min(1.04, viewportWidth / (right - left + CARD_WIDTH), viewportHeight / (bottom - top + CARD_HEIGHT))
      eng.cam.tzoom = Math.max(0.16, zoom)
      eng.cam.tx = -(left + right) * eng.cam.tzoom / 2 - drawerWidth / 2
      eng.cam.ty = -(top + bottom) * eng.cam.tzoom / 2 + (upper + viewportHeight / 2 - eng.height / 2)
      return
    }
    eng.cam.tx = 0
    eng.cam.ty = 0
    eng.cam.tzoom = eng.width < 768 ? 0.62 : 0.92
  }, [])

  useEffect(() => {
    const eng = engineRef.current
    if (!eng) return
    const sameScope = previousScope.current === scopeKey
    const inspectChanged = previousInspect.current !== requestedInspect
    const fresh = createGraphRuntime(nodes, edges)
    const structureChanged = fresh.nodes.length !== eng.nodes.length || fresh.nodes.some(node => !eng.nodeMap[node.id])
    if (sameScope) {
      fresh.nodes.forEach(node => {
        const previous = eng.nodeMap[node.id]
        if (!previous) return
        if (previous.position?.x === node.position?.x && previous.position?.y === node.position?.y) {
          Object.assign(node, { x: previous.x, y: previous.y, tx: previous.tx, ty: previous.ty })
        }
      })
    }
    const inspectNode = requestedInspect && fresh.nodeMap[requestedInspect] ? requestedInspect : null
    const inspectNodeLoaded = inspectNode && !eng.nodeMap[inspectNode]
    Object.assign(eng, fresh, { draggingNode: null, hoveredNodeId: null })
    if (!sameScope || inspectChanged || inspectNodeLoaded || (eng.selectedNodeId && !fresh.nodeMap[eng.selectedNodeId])) {
      eng.selectedNodeId = inspectNode
      setSelectedNodeIdState(inspectNode)
    }
    if (!sameScope) {
      eng.activeClusterFilter = null
      eng.storyActive = false
      eng.storyIndex = 0
      setActiveClusterFilterState(null)
      setStoryActiveState(false)
      setStoryIndexState(0)
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        canvasRef.current?.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 210, easing: 'ease-out' })
      }
    }
    if (!sameScope || structureChanged || inspectNodeLoaded) resetCamera()
    storiesRef.current = stories
    previousScope.current = scopeKey
    previousInspect.current = requestedInspect
  }, [nodes, edges, scopeKey, requestedInspect, resetCamera, stories])

  const openScope = (plant?: string, camera?: string, nodeId?: string) => {
    const next = new URLSearchParams(plant ? (camera ? { plant, camera } : { plant }) : {})
    if (nodeId) next.set('inspect', nodeId)
    if (next.toString() !== params.toString()) setParams(next)
    setDashboardOpen(false)
    setSearchQuery('')
    setSaveNotice('')
    setDetectionError('')
  }

  const handleResetAll = useCallback(() => {
    const eng = engineRef.current
    if (!eng) return
    resetCamera()
  }, [resetCamera])

  const zoomCamera = useCallback((factor: number) => {
    const eng = engineRef.current
    if (!eng) return
    eng.cam.tzoom = Math.min(2.6, Math.max(0.16, eng.cam.tzoom * factor))
  }, [])

  const stopAutoTraceStory = useCallback(() => {
    const eng = engineRef.current
    if (eng) eng.storyActive = false
    setStoryActiveState(false)
  }, [])

  const applyStoryStep = useCallback(
    (idx: number) => {
      const eng = engineRef.current
      if (!eng) return
      eng.storyIndex = idx
      setStoryIndexState(idx)
      const story = stories[idx]
      if (story) selectNode(story.focusNode, true)
    },
    [selectNode, stories],
  )

  const startAutoTraceStory = useCallback(() => {
    const eng = engineRef.current
    if (!eng || !stories.length) return
    eng.storyActive = true
    eng.activeClusterFilter = null
    setActiveClusterFilterState(null)
    setStoryActiveState(true)
    applyStoryStep(eng.storyIndex)
  }, [applyStoryStep, stories.length])

  const toggleAutoTraceStory = useCallback(() => {
    if (storyActive) stopAutoTraceStory()
    else startAutoTraceStory()
  }, [storyActive, startAutoTraceStory, stopAutoTraceStory])

  const stepStory = useCallback(
    (delta: number) => {
      const eng = engineRef.current
      if (!eng || !stories.length) return
      const next = (eng.storyIndex + delta + stories.length) % stories.length
      applyStoryStep(next)
    },
    [applyStoryStep, stories.length],
  )

  const handleToggleClusterFilter = useCallback(
    (cid: ClusterId) => {
      stopAutoTraceStory()
      const eng = engineRef.current
      if (!eng) return
      const next = eng.activeClusterFilter === cid ? null : cid
      eng.activeClusterFilter = next
      setActiveClusterFilterState(next)
    },
    [stopAutoTraceStory],
  )

  const handleToggleFlows = useCallback(() => {
    const eng = engineRef.current
    if (!eng) return
    eng.showFlows = !eng.showFlows
    setShowFlowsState(eng.showFlows)
  }, [])

  const handleToggleLabels = useCallback(() => {
    const eng = engineRef.current
    if (!eng) return
    eng.showLabels = !eng.showLabels
    setShowLabelsState(eng.showLabels)
  }, [])

  // Story auto-advance interval
  useEffect(() => {
    if (!storyActive) return
    const timer = window.setInterval(() => {
      stepStory(1)
    }, 6500)
    return () => window.clearInterval(timer)
  }, [storyActive, stepStory])

  // Keyboard shortcuts ('/' and 'Escape')
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (cart || (e.key === '/' && e.target instanceof HTMLElement && e.target.matches('input, select, textarea, [contenteditable]'))) return
      if (e.key === '/' && document.activeElement !== searchInputRef.current) {
        e.preventDefault()
        searchInputRef.current?.focus()
      } else if (e.key === 'Escape') {
        setSearchQuery('')
        searchInputRef.current?.blur()
        if (dashboardOpen) {
          setDashboardOpen(false)
        } else if (storyActive) {
          stopAutoTraceStory()
        } else {
          closeDossier()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [cart, dashboardOpen, storyActive, stopAutoTraceStory, closeDossier])

  // Canvas 2D Engine & Pointer Interactions
  useEffect(() => {
    const canvas = canvasRef.current
    const eng = engineRef.current
    if (!canvas || !eng) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const viewport = viewportRef.current
    if (!viewport) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const resizeCanvas = () => {
      const width = Math.round(viewport.clientWidth)
      const height = Math.round(viewport.clientHeight)
      if (!width || !height) return
      eng.width = width
      eng.height = height
      eng.dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = width * eng.dpr
      canvas.height = height * eng.dpr
      resetCamera()
    }
    resizeCanvas()
    const observer = new ResizeObserver(resizeCanvas)
    observer.observe(viewport)

    const screenToWorld = (x: number, y: number) => {
      const bounds = canvas.getBoundingClientRect()
      return {
        x: (x - bounds.left - eng.width / 2 - eng.cam.x) / eng.cam.zoom,
        y: (y - bounds.top - eng.height / 2 - eng.cam.y) / eng.cam.zoom,
      }
    }

    const hitTestNode = (x: number, y: number) => {
      const world = screenToWorld(x, y)
      for (let i = eng.nodes.length - 1; i >= 0; i--) {
        const node = eng.nodes[i]
        const dx = Math.abs(world.x - node.x)
        const dy = Math.abs(world.y - node.y)
        const hit = dx <= CARD_WIDTH / 2 && dy <= CARD_HEIGHT / 2
        if (hit) return node
      }
      return null
    }

    let pointer: number | null = null
    let dragOrigin: { x: number; y: number } | undefined
    const onPointerDown = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0) return
      pointer = event.pointerId
      canvas.setPointerCapture(pointer)
      const node = hitTestNode(event.clientX, event.clientY)
      const world = screenToWorld(event.clientX, event.clientY)
      eng.pointerDownPos = eng.lastPointer = { x: event.clientX, y: event.clientY }
      eng.hasDragged = false
      eng.draggingNode = node
      eng.isPanning = !node
      dragOrigin = node ? { x: world.x - node.x, y: world.y - node.y } : undefined
      canvas.style.cursor = 'grabbing'
    }

    const onPointerMove = (event: PointerEvent) => {
      if (!event.isPrimary) return
      if (event.pointerId !== pointer) {
        eng.hoveredNodeId = hitTestNode(event.clientX, event.clientY)?.id ?? null
        canvas.style.cursor = eng.hoveredNodeId ? 'pointer' : 'grab'
        return
      }
      const x = event.clientX, y = event.clientY
      if (!eng.hasDragged && Math.hypot(x - eng.pointerDownPos.x, y - eng.pointerDownPos.y) <= 4) return
      eng.hasDragged = true
      if (eng.draggingNode && dragOrigin) {
        const world = screenToWorld(x, y)
        eng.draggingNode.x = eng.draggingNode.tx = world.x - dragOrigin.x
        eng.draggingNode.y = eng.draggingNode.ty = world.y - dragOrigin.y
      } else if (eng.isPanning) {
        const dx = x - eng.lastPointer.x, dy = y - eng.lastPointer.y
        eng.cam.tx += dx
        eng.cam.x += dx
        eng.cam.ty += dy
        eng.cam.y += dy
      }
      eng.lastPointer = { x, y }
    }

    const endPointer = (event: PointerEvent) => {
      if (event.pointerId !== pointer) return
      pointer = null
      const hit = hitTestNode(event.clientX, event.clientY)
      if (event.type === 'pointerup' && !eng.hasDragged) {
        const world = screenToWorld(event.clientX, event.clientY)
        const target = hit && canvasAdd.current.get(hit.id)
        if (hit && target && world.x >= hit.x + CARD_WIDTH / 2 - 2 * ADD_INSET && world.y < hit.y - 1) {
          setAddTarget(target)
        } else if (hit?.classId || (hit?.detectionOn !== undefined && world.x >= hit.x + CARD_WIDTH / 2 - 43 && (!target || world.y >= hit.y - 1))) {
          canvasToggle.current(hit)
        } else if (hit) selectNode(hit.id, false)
        else closeDossier()
      }
      eng.isPanning = false
      eng.draggingNode = null
      dragOrigin = undefined
      canvas.style.cursor = hit ? 'pointer' : 'grab'
    }
    const onPointerLeave = () => { eng.hoveredNodeId = null }
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const factor = event.deltaY < 0 ? 1.12 : 0.89
      const newZoom = Math.min(2.6, Math.max(0.16, eng.cam.tzoom * factor))
      const ratio = newZoom / eng.cam.tzoom
      const bounds = canvas.getBoundingClientRect()
      const x = event.clientX - bounds.left - eng.width / 2
      const y = event.clientY - bounds.top - eng.height / 2
      eng.cam.tx = x - (x - eng.cam.tx) * ratio
      eng.cam.ty = y - (y - eng.cam.ty) * ratio
      eng.cam.tzoom = newZoom
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerup', endPointer)
    canvas.addEventListener('pointercancel', endPointer)
    canvas.addEventListener('lostpointercapture', endPointer)
    canvas.addEventListener('pointerleave', onPointerLeave)
    canvas.addEventListener('wheel', onWheel, { passive: false })

    const getTraceSet = (): { active: boolean; nodes: Set<string> | null; edges: Set<number> | null } => {
      if (eng.storyActive) {
        const story = storiesRef.current[eng.storyIndex]
        if (!story) return { active: false, nodes: null, edges: null }
        const nodeSet = new Set(story.nodes)
        const edgeSet = new Set<number>()
        eng.edges.forEach((e) => {
          if (nodeSet.has(e.from) && nodeSet.has(e.to)) edgeSet.add(e.id)
        })
        return { active: true, nodes: nodeSet, edges: edgeSet }
      }

      const focusId = eng.hoveredNodeId || (eng.activeClusterFilter ? null : eng.selectedNodeId)
      if (focusId) {
        const nodeSet = new Set<string>([focusId])
        const edgeSet = new Set<number>()

        const upQueue: Array<{ id: string; depth: number }> = [{ id: focusId, depth: 0 }]
        const visitedUp = new Set<string>([focusId])
        while (upQueue.length) {
          const cur = upQueue.shift()!
          if (cur.depth >= 2) continue
          eng.edges.forEach((e) => {
            if (e.to === cur.id && e.type !== 'backbone') {
              edgeSet.add(e.id)
              nodeSet.add(e.from)
              if (!visitedUp.has(e.from)) {
                visitedUp.add(e.from)
                upQueue.push({ id: e.from, depth: cur.depth + 1 })
              }
            }
          })
        }

        const downQueue: Array<{ id: string; depth: number }> = [{ id: focusId, depth: 0 }]
        const visitedDown = new Set<string>([focusId])
        while (downQueue.length) {
          const cur = downQueue.shift()!
          if (cur.depth >= 2) continue
          eng.edges.forEach((e) => {
            if (e.from === cur.id && e.type !== 'backbone') {
              edgeSet.add(e.id)
              nodeSet.add(e.to)
              if (!visitedDown.has(e.to)) {
                visitedDown.add(e.to)
                downQueue.push({ id: e.to, depth: cur.depth + 1 })
              }
            }
          })
        }

        if (focusId === 'core') {
          eng.edges.forEach((e) => {
            if (e.from === 'core') {
              edgeSet.add(e.id)
              nodeSet.add(e.to)
            }
          })
        }

        return { active: true, nodes: nodeSet, edges: edgeSet }
      }

      if (eng.activeClusterFilter) {
        const nodeSet = new Set<string>()
        const edgeSet = new Set<number>()
        eng.nodes.forEach((n) => {
          if (n.cluster === eng.activeClusterFilter) nodeSet.add(n.id)
        })
        eng.edges.forEach((e) => {
          if (nodeSet.has(e.from) || nodeSet.has(e.to)) {
            edgeSet.add(e.id)
          }
        })
        return { active: true, nodes: nodeSet, edges: edgeSet }
      }

      return { active: false, nodes: null, edges: null }
    }

    const drawBlueprintGrid = (color: string) => {
      const gridStep = 64 * eng.cam.zoom
      if (gridStep < 14) return

      const offsetX = (eng.width / 2 + eng.cam.x) % gridStep
      const offsetY = (eng.height / 2 + eng.cam.y) % gridStep

      ctx.save()
      ctx.strokeStyle = color
      ctx.globalAlpha = 0.26
      ctx.lineWidth = 1
      ctx.beginPath()
      for (let x = offsetX; x < eng.width; x += gridStep) {
        ctx.moveTo(x, 0)
        ctx.lineTo(x, eng.height)
      }
      for (let y = offsetY; y < eng.height; y += gridStep) {
        ctx.moveTo(0, y)
        ctx.lineTo(eng.width, y)
      }
      ctx.stroke()

      ctx.globalAlpha = 0.55
      ctx.beginPath()
      const ch = 3
      for (let x = offsetX; x < eng.width; x += gridStep * 2) {
        for (let y = offsetY; y < eng.height; y += gridStep * 2) {
          ctx.moveTo(x - ch, y)
          ctx.lineTo(x + ch, y)
          ctx.moveTo(x, y - ch)
          ctx.lineTo(x, y + ch)
        }
      }
      ctx.stroke()
      ctx.restore()
    }

    let rafId = 0
    const renderFrame = () => {

      const ease = motion.matches ? 1 : 0.12
      eng.cam.x += (eng.cam.tx - eng.cam.x) * ease
      eng.cam.y += (eng.cam.ty - eng.cam.y) * ease
      eng.cam.zoom += (eng.cam.tzoom - eng.cam.zoom) * ease

      eng.nodes.forEach((n) => {
        if (eng.draggingNode !== n) {
          n.x += (n.tx - n.x) * ease
          n.y += (n.ty - n.y) * ease
        }
      })

      ctx.save()
      ctx.scale(eng.dpr, eng.dpr)
      const style = getComputedStyle(canvas)
      const ink = style.getPropertyValue('--atlas-ink').trim()
      const muted = style.getPropertyValue('--atlas-muted').trim()
      const surface = style.getPropertyValue('--atlas-node-bg').trim() || '#1a1d1f'
      ctx.fillStyle = style.getPropertyValue('--atlas-canvas-bg').trim() || '#121415'
      ctx.fillRect(0, 0, eng.width, eng.height)

      drawBlueprintGrid(style.getPropertyValue('--line').trim())

      ctx.translate(eng.width / 2 + eng.cam.x, eng.height / 2 + eng.cam.y)
      ctx.scale(eng.cam.zoom, eng.cam.zoom)

      const trace = getTraceSet()

      eng.edges.forEach((e) => {
        const a = eng.nodeMap[e.from]
        const b = eng.nodeMap[e.to]
        if (!a || !b) return
        const direction = a.x <= b.x ? 1 : -1
        const ax = a.x + direction * CARD_WIDTH / 2
        const bx = b.x - direction * CARD_WIDTH / 2
        const curve = (bx - ax) * 0.55
        const cp1x = ax + curve, cp1y = a.y, cp2x = bx - curve, cp2y = b.y

        const inactive = a.detectionOn === false || b.detectionOn === false
        const isHighlighted = !inactive && !!trace.edges?.has(e.id)
        const isDimmed = inactive || (trace.active && !isHighlighted)
        const edgeColor = getNodeColor(b)

        ctx.save()
        ctx.beginPath()
        ctx.moveTo(ax, a.y)
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, bx, b.y)

        if (isHighlighted) {
          ctx.strokeStyle = edgeColor
          ctx.globalAlpha = 0.85
          ctx.lineWidth = 2.0 / eng.cam.zoom
          ctx.shadowColor = edgeColor
          ctx.shadowBlur = 10
        } else if (isDimmed) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)'
          ctx.globalAlpha = 0.2
          ctx.lineWidth = 0.8 / eng.cam.zoom
        } else {
          ctx.strokeStyle = e.type === 'backbone' ? 'rgba(226, 248, 255, 0.14)' : `${edgeColor}36`
          ctx.globalAlpha = 1
          ctx.lineWidth = (e.type === 'backbone' ? 1.0 : 1.15) / eng.cam.zoom
        }
        ctx.stroke()
        ctx.restore()

        if (eng.showFlows && !motion.matches && !isDimmed && (isHighlighted || e.type !== 'backbone')) {
          e.particles.forEach((p) => {
            p.t = (p.t + (isHighlighted ? p.speed * 1.9 : p.speed)) % 1
            const pt = cubicPoint(p.t, ax, a.y, cp1x, cp1y, cp2x, cp2y, bx, b.y)

            ctx.save()
            ctx.beginPath()
            const pr = (isHighlighted ? 2.8 : 1.8) / eng.cam.zoom
            ctx.arc(pt.x, pt.y, pr, 0, Math.PI * 2)
            ctx.fillStyle = isHighlighted ? '#FFFFFF' : edgeColor
            ctx.shadowColor = edgeColor
            ctx.shadowBlur = isHighlighted ? 12 : 6
            ctx.globalAlpha = isHighlighted ? 1 : 0.65
            ctx.fill()
            ctx.restore()
          })
        }
      })

      eng.nodes.forEach((n) => {
        const color = getNodeColor(n)
        const isSelected = eng.selectedNodeId === n.id
        const isHovered = eng.hoveredNodeId === n.id
        const isTraced = trace.active && trace.nodes ? trace.nodes.has(n.id) : true
        const isDimmed = trace.active && !isTraced

        ctx.save()
        ctx.globalAlpha = n.detectionOn === false ? (isDimmed ? 0.35 : 0.62) : isDimmed ? 0.3 : 1

        const left = n.x - CARD_WIDTH / 2
        const hasAdd = canvasAdd.current.has(n.id)
        const titleY = n.y - (n.classId ? 0 : 8)
        ctx.beginPath()
        ctx.roundRect(left, n.y - CARD_HEIGHT / 2, CARD_WIDTH, CARD_HEIGHT, 8)
        ctx.fillStyle = surface
        ctx.fill()
        if (n.detectionOn === true) {
          ctx.fillStyle = `${color}18`
          ctx.fill()
          ctx.shadowColor = color
          ctx.shadowBlur = 7
        }
        ctx.lineWidth = (isSelected || isHovered ? 2 : 1) / eng.cam.zoom
        ctx.strokeStyle = color
        ctx.stroke()
        ctx.shadowBlur = 0
        for (const x of [left, left + CARD_WIDTH]) {
          ctx.beginPath()
          ctx.arc(x, n.y, 4, 0, Math.PI * 2)
          ctx.fillStyle = surface
          ctx.fill()
          ctx.stroke()
        }
        ctx.beginPath()
        ctx.arc(left + 14, titleY, 3.5, 0, Math.PI * 2)
        ctx.fillStyle = color
        ctx.fill()
        if (eng.showLabels) {
          ctx.textAlign = 'left'
          ctx.textBaseline = 'middle'
          ctx.font = '600 15px "IBM Plex Sans", system-ui, sans-serif'
          ctx.fillStyle = ink
          ctx.fillText(n.label, left + 25, titleY, CARD_WIDTH - (hasAdd || n.detectionOn !== undefined ? 61 : 36))
          if (!n.classId) {
            ctx.font = '12px "IBM Plex Sans", system-ui, sans-serif'
            ctx.fillStyle = muted
            ctx.fillText(n.metric, left + 25, n.y + 12, CARD_WIDTH - (hasAdd && n.detectionOn !== undefined ? 64 : 36))
          }
        }
        if (n.detectionOn !== undefined) {
          ctx.textAlign = 'right'
          ctx.textBaseline = 'middle'
          ctx.font = '700 11px "IBM Plex Sans", system-ui, sans-serif'
          ctx.fillStyle = color
          ctx.fillText(n.detectionOn ? 'ON' : 'OFF', left + CARD_WIDTH - 12, hasAdd ? n.y + 12 : titleY)
        }
        if (hasAdd) {
          const x = left + CARD_WIDTH - ADD_INSET - 2
          const y = n.y - 14
          ctx.beginPath()
          ctx.roundRect(x - 10, y - 10, 20, 20, 4)
          ctx.fillStyle = `${color}24`
          ctx.fill()
          ctx.strokeStyle = ink
          ctx.lineWidth = 1.7
          ctx.beginPath()
          ctx.moveTo(x - 4, y)
          ctx.lineTo(x + 4, y)
          ctx.moveTo(x, y - 4)
          ctx.lineTo(x, y + 4)
          ctx.stroke()
        }
        ctx.restore()
      })

      ctx.restore()
      rafId = requestAnimationFrame(renderFrame)
    }

    rafId = requestAnimationFrame(renderFrame)

    return () => {
      cancelAnimationFrame(rafId)
      observer.disconnect()
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', endPointer)
      canvas.removeEventListener('pointercancel', endPointer)
      canvas.removeEventListener('lostpointercapture', endPointer)
      canvas.removeEventListener('pointerleave', onPointerLeave)
      canvas.removeEventListener('wheel', onWheel)
    }
  }, [selectNode, closeDossier, resetCamera])

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return nodes
    return nodes.filter(
      (n) =>
        n.label.toLowerCase().includes(q) ||
        n.fileId.toLowerCase().includes(q) ||
        n.metric.toLowerCase().includes(q) ||
        n.summary.toLowerCase().includes(q) ||
        CLUSTERS[n.cluster].label.toLowerCase().includes(q),
    )
  }, [searchQuery, nodes])

  const catalogSearchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const defs = topology.data?.definitions ?? []
    if (!q || !defs.length) return []
    const existingModelIds = new Set(nodes.map(n => n.modelId).filter(Boolean))
    const fallbackSite = siteId ?? operatorPlants[0]?.id ?? visiblePlants[0]?.id
    if (!fallbackSite) return []
    return defs
      .filter(model => !existingModelIds.has(model.id))
      .filter(model => {
        const hay = `${model.name} ${model.id} ${model.kind} ${model.status} ${model.classes.map(c => c.label).join(' ')}`.toLowerCase()
        return hay.includes(q)
      })
      .map(model => ({
        id: model.id,
        label: model.name,
        metric: `${model.status} · ${model.classes.length} classes`,
        route: `/site/${fallbackSite}/registry/models/${encodeURIComponent(model.id)}`,
        status: model.status,
      }))
  }, [searchQuery, topology.data?.definitions, nodes, siteId, operatorPlants, visiblePlants])

  const selectedNode = graphNodes.get(selectedNodeId ?? '')
  const selectedPlant = visiblePlants.find(plant => selectedNode?.id === plantNodeId(plant.id))
  const selectedCamera = selectedNode?.cluster === 'cameras' ? selectedNode : undefined
  const selectedInventory = selectedPlant && canView(selectedPlant.id, 'operations.manage')
    ? topology.data?.inventories[selectedPlant.id] : undefined
  const assignedByModel = new Map<string, Set<string>>()
  if (selectedPlant && selectedInventory) {
    for (const assignment of selectedInventory.assignments) {
      const modelId = modelIdOf(selectedPlant.id, assignment.instanceId)
      const assigned = assignedByModel.get(modelId) ?? new Set()
      assigned.add(assignment.cameraId)
      assignedByModel.set(modelId, assigned)
    }
  }

  const evidenceSite = selectedNode?.siteId ?? siteId
  const evidenceCamera = selectedCamera?.cameraId ?? scopedCamera?.id
  const events = evidenceSite && canView(evidenceSite, 'evidence.view') && (!selectedNode || selectedPlant || selectedCamera)
    ? EVIDENCE.filter(event => event.siteId === evidenceSite && (!evidenceCamera || event.cameraRef === evidenceCamera))
    : undefined
  const cartTarget = scopedPlant ?? selectedPlant ?? operatorPlants[0]
  const connected = (ids: string[]) => ids.map(id => graphNodes.get(id)).filter((node): node is AtlasNodeDef => !!node)
  const upstream = connected(adjIn[selectedNodeId ?? ''] ?? [])
  const downstream = connected(adjOut[selectedNodeId ?? ''] ?? [])
  const activeStory = storyActive ? stories[storyIndex] : undefined
  const availableInventory = siteId ? (inventory ? [[siteId, inventory]] as const : [])
    : operatorPlants.flatMap(plant => {
      const data = topology.data?.inventories[plant.id]
      return data ? [[plant.id, data] as const] : []
    })
  const allCameras = scopedCamera ? [scopedCamera] : availableInventory.flatMap(([, item]) => item.cameras)
  const assignedModels = new Set(availableInventory.flatMap(([plant, item]) =>
    item.assignments.filter(record => !scopedCamera || record.cameraId === scopedCamera.id).map(record => modelIdOf(plant, record.instanceId))))
  const modelsOn = new Set(availableInventory.flatMap(([plant, item]) => item.assignments
    .filter(record => record.enabledClasses.length && (!scopedCamera || record.cameraId === scopedCamera.id))
    .map(record => modelIdOf(plant, record.instanceId))))
  const alertPlants = (scopedPlant ? [scopedPlant] : visiblePlants).filter(plant => canView(plant.id, 'evidence.view'))
  const metrics = scopedCamera ? [
    { label: 'Camera status', value: scopedCamera.status },
    { label: 'Assigned models', value: assignedModels.size },
    { label: 'Models on', value: modelsOn.size },
    { label: 'Configured frame rate', value: `${scopedCamera.fps} fps` },
    { label: 'Work area', value: scopedCamera.zone },
  ] : [
    { label: siteId ? 'Plant snapshot' : 'Accessible plants', value: scopedPlant?.status ?? visiblePlants.length },
    ...(availableInventory.length ? [
      { label: 'Registered cameras', value: allCameras.length },
      { label: 'Online cameras', value: allCameras.filter(camera => camera.status === 'online').length },
      { label: 'Assigned models', value: assignedModels.size },
      { label: 'Models on', value: modelsOn.size },
    ] : []),
    ...(!siteId && operatorPlants.length && topology.data ? [{ label: 'Registered models', value: topology.data.definitions.length }] : []),
    ...(alertPlants.length ? [{ label: 'Open alarms', value: alertPlants.reduce((total, plant) => total + plant.openAlarms, 0) }] : []),
  ]
  const returnParams = new URLSearchParams(params)
  if (selectedNode) returnParams.set('inspect', selectedNode.id)
  else returnParams.delete('inspect')
  const returnPath = `/system-map${returnParams.size ? `?${returnParams}` : ''}`
  const openCart = (plant: string, camera?: string) => {
    if (canView(plant, 'operations.manage')) setCart({ siteId: plant, cameraId: camera })
  }
  const inspect = (id: string) => {
    stopAutoTraceStory()
    selectNode(id)
    setDetectionError('')
  }
  const workspaceLink = { atlasReturnTo: returnPath }
  const accessPlant = [scopedPlant, selectedPlant, ...visiblePlants].find(plant => plant && canView(plant.id, 'access.manage'))
  const modelChecks = selectedNode?.cluster === 'models'
    ? downstream.filter(node => node.cluster === 'checks') : []
  const isAdmin = session?.role === 'Admin'
  const addTargets = new Map<string, AddTarget>()
  if (isAdmin) {
    for (const node of nodes) {
      const target = { label: node.label, siteId: node.siteId ?? siteId, cameraId: node.cameraId, modelId: node.modelId }
      if (node.id === 'core' && session?.authSource !== 'api') addTargets.set(node.id, { ...target, actions: ['plant'] })
      if (node.cluster === 'plants') addTargets.set(node.id, { ...target, actions: ['camera'] })
      if (node.cluster === 'cameras') addTargets.set(node.id, { ...target, actions: ['assignment', 'model'] })
      if (node.id === 'fleet:models' || node.id === 'workspace:registry') addTargets.set(node.id, { ...target, actions: ['model'] })
      if (node.cluster === 'modules') addTargets.set(node.id, { ...target, cameraId: scopedCamera?.id, actions: ['model'] })
    }
  }
  useEffect(() => { canvasAdd.current = addTargets })
  const selectedAdd = selectedNode && addTargets.get(selectedNode.id)
  const scopeAdd: AddTarget = scopedCamera
    ? { label: scopedCamera.name, siteId, cameraId: scopedCamera.id, actions: ['assignment', 'model'] }
    : scopedPlant ? { label: scopedPlant.city, siteId, actions: ['camera', 'model'] }
      : { label: 'Fleet', actions: session?.authSource === 'api' ? ['model'] : ['plant', 'model'] }

  return (
    <div className="atlas-root">
      <div className="atlas-viewport" ref={viewportRef}>
        <canvas ref={canvasRef} className="atlas-canvas-el" aria-label="System Map workflow canvas. Use node search or the plant and camera selectors to navigate by keyboard." />
      </div>

      <header className="atlas-top" ref={mastheadRef}>
        <div className="atlas-masthead">
          <div className="atlas-brand">
            <Link className="atlas-action atlas-back-btn" to="/" aria-label="Back to Fleet Overview">
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Back</span>
            </Link>
            <h1>SafeAct <span>// Workflow</span></h1>
          </div>
          <nav className="atlas-scope-nav" aria-label="System Map scope">
            <button type="button" onClick={() => openScope()} aria-current={!siteId ? 'location' : undefined}>Fleet</button>
            {scopedPlant && <><ChevronRight size={13} aria-hidden="true" /><button type="button" onClick={() => openScope(siteId)} aria-current={!scopedCamera ? 'location' : undefined}>{scopedPlant.name}</button></>}
            {scopedCamera && <><ChevronRight size={13} aria-hidden="true" /><span aria-current="location">{scopedCamera.id} · {scopedCamera.name}</span></>}
          </nav>
          <div className="atlas-explorer-controls">
            <label>Plant<select value={siteId ?? ''} onChange={event => openScope(event.target.value || undefined)}>
              <option value="">All accessible plants ({visiblePlants.length})</option>
              {visiblePlants.map(plant => <option key={plant.id} value={plant.id}>{plant.name} ({plant.city})</option>)}
            </select></label>
            {inventory && <label>Camera<select value={scopedCamera?.id ?? ''} onChange={event => openScope(siteId, event.target.value || undefined)}>
              <option value="">All cameras ({inventory.cameras.length})</option>
              {inventory.cameras.map(camera => <option key={camera.id} value={camera.id}>{camera.id} · {camera.name}</option>)}
            </select></label>}
          </div>
        </div>

        <div className="atlas-top-actions">
          {isAdmin && <button type="button" className="atlas-action primary" aria-label="Add to workflow" onClick={() => setAddTarget(selectedAdd ?? scopeAdd)}><Plus size={16} aria-hidden="true" /><span>Add<span className="atlas-add-action-label"> to workflow</span></span></button>}
          <div className="atlas-search-box">
            <div className="atlas-search"><Search size={15} aria-hidden="true" />
              <input ref={searchInputRef} value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder="Find a node" aria-label="Find a node" />
              {searchQuery && <button type="button" className="atlas-icon-button" aria-label="Clear search" onClick={() => setSearchQuery('')}><X size={15} /></button>}
            </div>
            {!!searchQuery.trim() && <div className="atlas-search-results">
              {!searchMatches.length && !catalogSearchMatches.length && <p className="atlas-empty-text">No nodes match your search.</p>}
              {searchMatches.slice(0, 10).map(node => <button key={node.id} type="button" className="atlas-list-node" onClick={() => {
                setSearchQuery('')
                inspect(node.classId ? `model:${node.modelId}` : node.id)
              }}>
                <i className="atlas-dot" style={{ background: getNodeColor(node) }} />
                <span><strong>{node.label}</strong><small>{node.metric}</small></span><ChevronRight size={14} />
              </button>)}
              {catalogSearchMatches.slice(0, 6).map(item => <Link key={`cat:${item.id}`} className="atlas-list-node" to={item.route} onClick={() => setSearchQuery('')}>
                <i className="atlas-dot" style={{ background: item.status === 'absent' ? STATUS_COLORS.offline : CLUSTERS.models.color }} />
                <span><strong>{item.label}</strong><small>Catalogue · {item.metric}</small></span><ChevronRight size={14} />
              </Link>)}
            </div>}
          </div>
          {!!stories.length && <button type="button" className="atlas-action" aria-pressed={storyActive} onClick={toggleAutoTraceStory}>{storyActive ? 'End tour' : 'Tour'}</button>}
        </div>
      </header>

      <div className="atlas-notices">
        {scopeNotice && <p className="atlas-message" role="status">{scopeNotice} <button type="button" className="atlas-action" onClick={() => openScope(siteId)}>Update link</button></p>}
        {topology.error && <p className="atlas-message" role="alert">{topology.error} <button type="button" className="atlas-action" onClick={topology.reload}>Retry</button></p>}
        {detectionError && <p className="atlas-message" role="alert">{detectionError}<button type="button" className="atlas-icon-button" onClick={() => setDetectionError('')} aria-label="Dismiss error"><X size={15} /></button></p>}
        {saveNotice && <div className="atlas-message success" role="status">{saveNotice}<button type="button" className="atlas-icon-button" aria-label="Dismiss save message" onClick={() => setSaveNotice('')}><X size={15} /></button></div>}
      </div>

      {topology.loading && !topology.data && siteKey && <div className="atlas-canvas-message" role="status">Loading camera inventory…</div>}
      {!visiblePlants.length && <div className="atlas-canvas-message">No plants are shared with this account.</div>}
      {scopedCamera && !assignedModels.size && <div className="atlas-canvas-message">No sub-models assigned. Use Configuration cart to assign AI models and sub-models.</div>}
      {scopedCamera && assignedModels.size > 0 && !selectedNode && !saveNotice && <div className="atlas-canvas-message">Select a sub-model to toggle its detections cleanly.</div>}
      {activeStory && <div className="atlas-tour">
        <div><strong>{activeStory.title}</strong><p>{activeStory.narrative}</p></div>
        <button type="button" className="atlas-icon-button" aria-label="Previous tour stop" onClick={() => stepStory(-1)}><ArrowLeft size={16} /></button>
        <button type="button" className="atlas-icon-button" aria-label="Next tour stop" onClick={() => stepStory(1)}><ArrowRight size={16} /></button>
      </div>}

      <nav className="atlas-dock" ref={dockRef} aria-label="Atlas navigation controls">
        <div className="atlas-board-legend" aria-label="Trace node types">
          {CLUSTER_DOCK_ORDER.filter(cluster => nodes.some(node => node.cluster === cluster)).map(cluster => (
            <button key={cluster} type="button" aria-pressed={activeClusterFilter === cluster} onClick={() => handleToggleClusterFilter(cluster)}>
              <i className="atlas-dot" style={{ background: CLUSTERS[cluster].color }} />{CLUSTERS[cluster].short.toLowerCase()}
            </button>
          ))}
        </div>
        <div className="atlas-board-tools">
          <button type="button" className="atlas-action" aria-expanded={dashboardOpen} aria-controls={dashboardOpen ? 'atlas-dashboard' : undefined} onClick={() => {
            if (!dashboardOpen) closeDossier()
            setDashboardOpen(!dashboardOpen)
          }}><LayoutDashboard size={14} /> Dashboard</button>
          {accessPlant && <Link className="atlas-action" state={workspaceLink} to={`/site/${accessPlant.id}/access`}><ShieldCheck size={14} /> Access control</Link>}
          {cartTarget && canView(cartTarget.id, 'operations.manage') && <button type="button" className="atlas-action primary" onClick={() => openCart(cartTarget.id, scopedCamera?.id ?? selectedCamera?.cameraId)}>Configuration cart</button>}
          <button type="button" className="atlas-action" aria-pressed={showFlows} onClick={handleToggleFlows}>Flows</button>
          <button type="button" className="atlas-action" aria-pressed={showLabels} onClick={handleToggleLabels}>Labels</button>
          <button type="button" className="atlas-icon-button" aria-label="Zoom out" onClick={() => zoomCamera(0.82)}><Minus size={16} /></button>
          <button type="button" className="atlas-icon-button" aria-label="Zoom in" onClick={() => zoomCamera(1.2)}><Plus size={16} /></button>
          <button type="button" className="atlas-icon-button" aria-label="Fit view" title="Fit view" onClick={handleResetAll}><Maximize size={15} /></button>
        </div>
      </nav>

      {dashboardOpen && <aside id="atlas-dashboard" className="atlas-dashboard" aria-label="Map dashboard">
        <div className="atlas-pane-header"><h2>{scopedCamera?.name ?? scopedPlant?.name ?? 'Fleet'} dashboard</h2><button type="button" className="atlas-icon-button" aria-label="Close dashboard" onClick={() => setDashboardOpen(false)}><X size={16} /></button></div>
        <div className="atlas-inspector-body">
          <dl className="atlas-metrics" aria-label="Scope summary">
            {metrics.map(metric => <div key={metric.label}><dt>{metric.label}</dt><dd>{metric.value}</dd></div>)}
          </dl>
          {!scopedPlant && <section className="atlas-detail-section"><h4>Plants</h4>
            {visiblePlants.map(plant => <button type="button" key={plant.id} className="atlas-detail-link" onClick={() => openScope(plant.id)}>{plant.name}<span>{plant.status}</span><ChevronRight size={14} /></button>)}
          </section>}
          {scopedPlant && <div className="atlas-detail-actions">
            <Link className="atlas-action" state={workspaceLink} to={`/site/${scopedPlant.id}`}>Plant analytics <ArrowRight size={14} /></Link>
            {canView(scopedPlant.id, 'access.manage') && <Link className="atlas-action" state={workspaceLink} to={`/site/${scopedPlant.id}/access`}>Shared and User Management</Link>}
            {canView(scopedPlant.id, 'anpr.analytics.view') && <Link className="atlas-action" state={workspaceLink} to={`/site/${scopedPlant.id}/module/access`}>Access &amp; ANPR</Link>}
          </div>}
        </div>
      </aside>}

        {selectedNode && <aside className="atlas-inspector" aria-label="Selected node" key={selectedNode.id}>
          <div className="atlas-pane-header">
            <h2>Node details</h2>
            <button type="button" className="atlas-icon-button" onClick={closeDossier} aria-label="Close node details"><X size={16} /></button>
          </div>
          <div className="atlas-inspector-body">
            <div className="atlas-node-heading">
              <small>{selectedNode.fileId}</small>
              <h3>{selectedNode.label}</h3>
              <span><i className="atlas-dot" style={{ background: getNodeColor(selectedNode) }} />{selectedNode.metric}</span>
            </div>
            <p>{selectedNode.summary}</p>

            <div className="atlas-detail-actions">
              {selectedAdd && <button type="button" className="atlas-action primary" onClick={() => setAddTarget(selectedAdd)}><Plus size={15} aria-hidden="true" />Add to node</button>}
              {selectedPlant && selectedPlant.id !== siteId && <button className="atlas-action primary" type="button" onClick={() => openScope(selectedPlant.id)}>Explore plant <ArrowRight size={14} /></button>}
              {selectedCamera && selectedCamera.cameraId !== scopedCamera?.id && <button className="atlas-action primary" type="button" onClick={() => openScope(selectedCamera.siteId, selectedCamera.cameraId)}>Explore camera <ArrowRight size={14} /></button>}
              {selectedNode.siteId && canView(selectedNode.siteId, 'operations.manage') && <button type="button" className="atlas-action" onClick={() => openCart(selectedNode.siteId!, selectedNode.cameraId)}>Configure</button>}
              {selectedNode.route && <Link className="atlas-action" state={workspaceLink} to={selectedNode.route}>{selectedCamera ? 'Open AI & sub-models' : 'Open workspace'} <ArrowRight size={14} /></Link>}
            </div>

            {!!modelChecks.length && <section className="atlas-detail-section atlas-check-section" aria-label="Detection switches">
              <h4>Enabled detections</h4>
              <button type="button" className="atlas-detection-switch atlas-model-switch" aria-pressed={selectedNode.detectionOn} disabled={savingDetection} onClick={() => void toggleDetection(selectedNode)}>
                <Power size={16} aria-hidden="true" /> Sub-model detection <strong>{selectedNode.detectionOn ? 'On' : 'Off'}</strong>
              </button>
              <div className="atlas-check-list">
                {modelChecks.map(check => <button key={check.id} type="button" className="atlas-detection-switch" aria-pressed={check.detectionOn} disabled={savingDetection} onClick={() => void toggleDetection(check)}>
                  <i className="atlas-dot" />{check.label}<strong>{check.detectionOn ? 'On' : 'Off'}</strong>
                </button>)}
              </div>
            </section>}

            {(selectedNode.kpis.length > 0 || !!selectedNode.metadata?.length) && <dl className="atlas-data-list">
              {[...selectedNode.kpis, ...selectedNode.metadata ?? []].map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}
            </dl>}

            {!!selectedNode.destinations?.length && <section className="atlas-detail-section">
              <h4>{selectedNode.destinationLabel ?? 'Pages in this workspace'}</h4>
              {selectedNode.destinations.map(item => <Link className="atlas-detail-link" key={item.route} state={workspaceLink} to={item.route}>{item.label}<ChevronRight size={14} /></Link>)}
            </section>}

            {selectedPlant && selectedInventory && <section className="atlas-detail-section">
              <h4>Camera assignments by model</h4>
              {!assignedByModel.size && <p className="atlas-empty-text">No models are assigned at this plant.</p>}
              {[...assignedByModel.entries()].map(([id, cameras]) => <details key={id}>
                <summary>{topology.data?.definitions.find(item => item.id === id)?.name ?? id} <span>{cameras.size}</span></summary>
                {selectedInventory.cameras.filter(camera => cameras.has(camera.id)).map(camera => (
                  <button type="button" className="atlas-detail-link" key={camera.id} onClick={() => openScope(selectedPlant.id, camera.id)}>{camera.id} · {camera.name}<ChevronRight size={14} /></button>
                ))}
              </details>)}
            </section>}

            {events && <section className="atlas-detail-section">
              <h4>Evidence Room clips <span>{events.length}</span></h4>
              {!events.length && <p className="atlas-empty-text">No recorded clips for this view.</p>}
              {events.slice(0, 5).map(event => <Link className="atlas-event" key={event.id} state={workspaceLink} to={`/site/${event.siteId}/evidence?clip=${encodeURIComponent(event.id)}`}>
                <i className={`atlas-dot ${event.severity}`} /><span><strong>{event.headline}</strong><small>{event.cameraRef} · {event.time} · {event.severity}</small></span>
                <ChevronRight size={14} />
              </Link>)}
              {events.length > 5 && <Link className="atlas-detail-link" state={workspaceLink} to={`/site/${evidenceSite}/evidence`}>See all evidence <ChevronRight size={14} /></Link>}
            </section>}

            {([['Incoming connections', upstream], ['Outgoing connections', downstream.filter(node => !node.classId)]] as const).map(([label, connections]) =>
              connections.length > 0 && <section className="atlas-detail-section" key={label}><h4>{label} <span>{connections.length}</span></h4>
                {connections.map(node => <button className="atlas-detail-link" type="button" key={node.id} onClick={() => inspect(node.id)}>{node.label}<ChevronRight size={14} /></button>)}
              </section>
            )}
          </div>
        </aside>}

      {isAdmin && addTarget && <WorkflowAdd
        target={addTarget}
        onClose={() => setAddTarget(undefined)}
        onPlant={plant => {
          setAddTarget(undefined)
          openScope(plant.id)
          setSaveNotice(`${plant.name} (${plant.city}) added. Add cameras from Control Room or Configuration cart.`)
        }}
        onModel={model => {
          setAddTarget(undefined)
          openScope(undefined, undefined, `fleet-model:${model.id}`)
          setSaveNotice(`${model.name} registered.`)
        }}
        onCart={(kind, model) => {
          const targetSite = addTarget.siteId
          if (!targetSite || !canView(targetSite, 'operations.manage')) return
          setAddTarget(undefined)
          setCart({ siteId: targetSite, cameraId: addTarget.cameraId, startCamera: kind === 'camera', modelId: model?.id })
        }}
      />}
      {cart && canView(cart.siteId, 'operations.manage') && <ConfigurationCart
        plants={operatorPlants}
        inventories={topology.data?.inventories ?? {}}
        definitions={topology.data?.definitions ?? []}
        initialSiteId={cart.siteId}
        initialCameraId={cart.cameraId}
        initialModelId={cart.modelId}
        startCameraEditor={cart.startCamera}
        onClose={() => setCart(undefined)}
        onSaved={(plant, camera, message) => {
          openScope(plant, camera)
          setSaveNotice(message)
        }}
      />}
    </div>
  )
}
