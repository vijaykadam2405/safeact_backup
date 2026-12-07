import { cameraCompatibility, type Camera, type CameraAssignment, type CameraLifecycleState } from '@/domain/camera'
import { createInstance } from '@/domain/model'
import {
  buildAssignmentsForProfile,
  DEFAULT_PROFILES,
  defaultZoneRule,
  type DeploymentProfile,
  type ZoneRule,
} from '@/domain/provisioning'
import { readJson, writeJson } from '@/lib/storage'
import { APPLIANCES } from '@/registry'
import { services } from '@/services'

const JOB_PREFIX = 'safeact:provision-job:v1:'
const RULES_PREFIX = 'safeact:provision-rules:v1:'
const PROFILES_PREFIX = 'safeact:provision-profiles:v1:'

export interface ZoneProgress {
  zone: string
  profileName: string
  agentId: string
  concurrencyLimit: number
  total: number
  queued: number
  testing: number
  configuring: number
  waiting: number
  active: number
  failed: number
  done: number
}

export interface ProvisioningFailedItem {
  cameraId: string
  name: string
  zone: string
  reason: string
  streamUrl: string
  width: number
}

export interface ProvisioningSummary {
  siteId: string
  jobId: string
  status: 'idle' | 'scheduled' | 'running' | 'paused' | 'load_paused' | 'completed' | 'cancelled'
  scheduleMode: 'immediate' | 'off-hours'
  pilotPhase: 'pending' | 'running' | 'passed' | 'halted'
  pilotSize: number
  pilotDone: number
  pilotFailed: number
  startedAt: string
  updatedAt: string
  total: number
  done: number
  pct: number
  etaSeconds: number
  counts: Record<CameraLifecycleState, number>
  zones: ZoneProgress[]
  failedItems: ProvisioningFailedItem[]
  systemLoad: {
    cpuPct: number
    gpuPct: number
    networkPct: number
    status: 'Healthy' | 'Throttling' | 'Load Guard Paused'
    recommendedNodes: number
  }
  logs: string[]
}

interface InternalCameraTask {
  cameraId: string
  name: string
  zone: string
  streamUrl: string
  width: number
  state: CameraLifecycleState
  reason?: string
  updatedAt: string
  isPilot: boolean
}

interface StoredJob {
  jobId: string
  siteId: string
  status: ProvisioningSummary['status']
  scheduleMode: 'immediate' | 'off-hours'
  pilotOverride: boolean
  startedAt: string
  updatedAt: string
  tasks: InternalCameraTask[]
  logs: string[]
}

type Listener = (summary: ProvisioningSummary | null) => void

const listeners = new Map<string, Set<Listener>>()
const activeTimers = new Map<string, number>()

export function loadProfiles(siteId: string): DeploymentProfile[] {
  const custom = readJson<DeploymentProfile[]>(`${PROFILES_PREFIX}${siteId}`, [])
  return [...DEFAULT_PROFILES, ...custom]
}

export function saveCustomProfile(siteId: string, profile: DeploymentProfile): DeploymentProfile[] {
  const custom = readJson<DeploymentProfile[]>(`${PROFILES_PREFIX}${siteId}`, [])
  const next = [...custom.filter(p => p.id !== profile.id), { ...profile, builtin: false }]
  writeJson(`${PROFILES_PREFIX}${siteId}`, next)
  return [...DEFAULT_PROFILES, ...next]
}

export function loadZoneRules(siteId: string, zones: string[]): ZoneRule[] {
  const stored = readJson<ZoneRule[]>(`${RULES_PREFIX}${siteId}`, [])
  const map = new Map(stored.map(r => [r.zone.toLowerCase(), r]))
  const knownZones = [...new Set([...stored.map(r => r.zone), ...zones])].filter(Boolean)
  return knownZones.map(z => map.get(z.toLowerCase()) ?? defaultZoneRule(z))
}

export function saveZoneRule(siteId: string, rule: ZoneRule): ZoneRule[] {
  const stored = readJson<ZoneRule[]>(`${RULES_PREFIX}${siteId}`, [])
  const next = [...stored.filter(r => r.zone.toLowerCase() !== rule.zone.toLowerCase()), rule]
  writeJson(`${RULES_PREFIX}${siteId}`, next)
  return next
}

function summarizeJob(job: StoredJob | null, siteId: string): ProvisioningSummary | null {
  if (!job) return null
  const profiles = loadProfiles(siteId)
  const rules = loadZoneRules(siteId, [...new Set(job.tasks.map(t => t.zone))])
  const ruleMap = new Map(rules.map(r => [r.zone.toLowerCase(), r]))
  const profileMap = new Map(profiles.map(p => [p.id, p]))

  const counts: Record<CameraLifecycleState, number> = {
    queued: 0,
    testing: 0,
    configuring: 0,
    waiting_activation: 0,
    active: 0,
    failed: 0,
  }

  const zoneBuckets = new Map<string, InternalCameraTask[]>()
  const failedItems: ProvisioningFailedItem[] = []
  let pilotDone = 0
  let pilotFailed = 0
  let pilotSize = 0

  for (const t of job.tasks) {
    counts[t.state]++
    if (t.isPilot) {
      pilotSize++
      if (t.state === 'active') pilotDone++
      if (t.state === 'failed') pilotFailed++
    }
    if (t.state === 'failed') {
      failedItems.push({
        cameraId: t.cameraId,
        name: t.name,
        zone: t.zone,
        reason: t.reason || 'Stream probe failed',
        streamUrl: t.streamUrl,
        width: t.width,
      })
    }
    const list = zoneBuckets.get(t.zone) ?? []
    list.push(t)
    zoneBuckets.set(t.zone, list)
  }

  const zones: ZoneProgress[] = [...zoneBuckets.entries()].map(([zone, tasks]) => {
    const rule = ruleMap.get(zone.toLowerCase()) ?? defaultZoneRule(zone)
    const profile = profileMap.get(rule.profileId) ?? profiles[0]
    let queued = 0, testing = 0, configuring = 0, waiting = 0, active = 0, failed = 0
    for (const t of tasks) {
      if (t.state === 'queued') queued++
      else if (t.state === 'testing') testing++
      else if (t.state === 'configuring') configuring++
      else if (t.state === 'waiting_activation') waiting++
      else if (t.state === 'active') active++
      else failed++
    }
    return {
      zone,
      profileName: profile?.name ?? 'Default',
      agentId: rule.agentId,
      concurrencyLimit: rule.concurrencyLimit,
      total: tasks.length,
      queued,
      testing,
      configuring,
      waiting,
      active,
      failed,
      done: active + failed,
    }
  })

  const total = job.tasks.length
  const done = counts.active + counts.failed
  const pct = total ? Math.round((done / total) * 100) : 0
  const remaining = total - done

  // Synthetic system load driven cleanly by active + in-flight cameras
  const activePressure = counts.active * 0.42 + (counts.testing + counts.configuring + counts.waiting_activation) * 1.15
  const appliance = APPLIANCES[0]
  const recommendedNodes = Math.max(1, Math.ceil((counts.active + counts.waiting_activation) / appliance.shardAbove))
  const perNodeLoad = activePressure / recommendedNodes
  const gpuPct = Math.min(94, Math.max(8, Math.round(18 + perNodeLoad * 0.65)))
  const cpuPct = Math.min(92, Math.max(12, Math.round(16 + (counts.testing * 2.1) + perNodeLoad * 0.5)))
  const networkPct = Math.min(89, Math.max(6, Math.round(10 + (counts.active * 0.14) + counts.testing * 1.2)))

  const loadStatus: ProvisioningSummary['systemLoad']['status'] =
    job.status === 'load_paused'
      ? 'Load Guard Paused'
      : gpuPct >= 78 || cpuPct >= 78
      ? 'Throttling'
      : 'Healthy'

  const pilotFinished = job.tasks.filter(t => t.isPilot).every(t => t.state === 'active' || t.state === 'failed')
  const pilotPhase: ProvisioningSummary['pilotPhase'] =
    pilotSize === 0
      ? 'passed'
      : !pilotFinished
      ? 'running'
      : !job.pilotOverride && pilotFailed > Math.max(3, Math.ceil(pilotSize * 0.4))
      ? 'halted'
      : 'passed'

  const etaSeconds =
    job.status === 'completed' || remaining === 0
      ? 0
      : Math.max(5, Math.ceil(remaining * 0.45))

  return {
    siteId,
    jobId: job.jobId,
    status: job.status,
    scheduleMode: job.scheduleMode,
    pilotPhase,
    pilotSize,
    pilotDone,
    pilotFailed,
    startedAt: job.startedAt,
    updatedAt: job.updatedAt,
    total,
    done,
    pct,
    etaSeconds,
    counts,
    zones,
    failedItems,
    systemLoad: {
      cpuPct,
      gpuPct,
      networkPct,
      status: loadStatus,
      recommendedNodes,
    },
    logs: job.logs.slice(0, 8),
  }
}

function notify(siteId: string, job: StoredJob | null) {
  const summary = summarizeJob(job, siteId)
  const subs = listeners.get(siteId)
  if (subs) subs.forEach(fn => fn(summary))
}

function loadJob(siteId: string): StoredJob | null {
  return readJson<StoredJob | null>(`${JOB_PREFIX}${siteId}`, null)
}

function saveJob(siteId: string, job: StoredJob | null) {
  writeJson(`${JOB_PREFIX}${siteId}`, job)
  notify(siteId, job)
}

export function getProvisioningSummary(siteId: string): ProvisioningSummary | null {
  return summarizeJob(loadJob(siteId), siteId)
}

export function subscribeProvisioning(siteId: string, callback: Listener): () => void {
  const set = listeners.get(siteId) ?? new Set<Listener>()
  set.add(callback)
  listeners.set(siteId, set)
  const job = loadJob(siteId)
  callback(summarizeJob(job, siteId))

  // Resume interrupted active job idempotently if reloaded mid-run
  if (job && (job.status === 'running' || job.status === 'load_paused') && !activeTimers.has(siteId)) {
    scheduleStep(siteId)
  }

  return () => {
    set.delete(callback)
  }
}

async function runTick(siteId: string) {
  const job = loadJob(siteId)
  if (!job || (job.status !== 'running' && job.status !== 'load_paused')) {
    stopTimer(siteId)
    return
  }

  const nowIso = new Date().toISOString()
  const [cameras, definitions, instances] = await Promise.all([
    services.cameras.list(siteId),
    services.models.listDefinitions(),
    services.models.listInstances(siteId),
  ])
  const camMap = new Map(cameras.map(c => [c.id, c]))
  const profiles = loadProfiles(siteId)
  const rules = loadZoneRules(siteId, [...new Set(job.tasks.map(t => t.zone))])
  const ruleMap = new Map(rules.map(r => [r.zone.toLowerCase(), r]))
  const profileMap = new Map(profiles.map(p => [p.id, p]))

  // 1. Check Pilot Gate first
  const pilotTasks = job.tasks.filter(t => t.isPilot)
  const pilotStillRunning = pilotTasks.some(t => t.state !== 'active' && t.state !== 'failed')
  const pilotFailedCount = pilotTasks.filter(t => t.state === 'failed').length

  if (!pilotStillRunning && !job.pilotOverride && pilotTasks.length > 0 && pilotFailedCount > Math.max(3, Math.ceil(pilotTasks.length * 0.4))) {
    job.status = 'paused'
    job.updatedAt = nowIso
    job.logs.unshift(`Pilot batch halted (${pilotFailedCount}/${pilotTasks.length} failed). Review failures before releasing fleet.`)
    saveJob(siteId, job)
    stopTimer(siteId)
    return
  }

  // 2. Check Load Guard before Wave Activation
  const currentSummary = summarizeJob(job, siteId)!
  if (job.status === 'load_paused') {
    // Cool down one cycle and resume adaptive smaller waves
    job.status = 'running'
    job.logs.unshift(`Load guard cooled down (${currentSummary.systemLoad.gpuPct}% GPU). Resuming wave activation.`)
  } else if (currentSummary.systemLoad.gpuPct >= 90 && currentSummary.counts.waiting_activation > 0) {
    job.status = 'load_paused'
    job.updatedAt = nowIso
    job.logs.unshift(`Load guard paused activations (${currentSummary.systemLoad.gpuPct}% GPU / ${currentSummary.systemLoad.cpuPct}% CPU).`)
    saveJob(siteId, job)
    scheduleStep(siteId, 450)
    return
  }

  const cameraUpdates: Camera[] = []
  const newAssignments: CameraAssignment[] = []
  const ensuredInstances = new Map(instances.map(i => [i.modelId, i]))

  // 3. Wave Activation: promote waiting_activation -> active in adaptive waves
  const waveCap = currentSummary.systemLoad.gpuPct > 75 ? 6 : 16
  let activatedInWave = 0
  for (const task of job.tasks) {
    if (task.state !== 'waiting_activation') continue
    if (pilotStillRunning && !task.isPilot) continue
    if (activatedInWave >= waveCap) break
    const cam = camMap.get(task.cameraId)
    if (!cam) {
      task.state = 'failed'
      task.reason = 'Camera removed before activation'
      task.updatedAt = nowIso
      continue
    }
    const rule = ruleMap.get(task.zone.toLowerCase()) ?? defaultZoneRule(task.zone)
    const profile = profileMap.get(rule.profileId) ?? profiles[0]
    const profileAssignments = buildAssignmentsForProfile(siteId, cam.id, profile, definitions)

    // Verify compatibility for models in profile
    const incompatibleReasons: string[] = []
    const compatibleAssignments: CameraAssignment[] = []
    for (const asg of profileAssignments) {
      const modelId = asg.instanceId.replace(`${siteId}:`, '')
      const def = definitions.find(d => d.id === modelId)
      if (!def) continue
      const compat = cameraCompatibility({ ...cam, status: 'online', lifecycleState: 'active' }, def)
      if (compat.ok) {
        if (!ensuredInstances.has(def.id)) {
          const inst = await services.models.saveInstance({ ...createInstance(def, siteId), enabled: true })
          ensuredInstances.set(def.id, inst)
        }
        compatibleAssignments.push(asg)
      } else {
        incompatibleReasons.push(...compat.reasons)
      }
    }

    if (compatibleAssignments.length === 0 && incompatibleReasons.length > 0) {
      task.state = 'failed'
      task.reason = incompatibleReasons[0]
      task.updatedAt = nowIso
      cameraUpdates.push({
        ...cam,
        status: 'offline',
        lifecycleState: 'failed',
        failureReason: incompatibleReasons[0],
        stateUpdatedAt: nowIso,
        health: { ...cam.health, lastError: incompatibleReasons[0] },
      })
      continue
    }

    newAssignments.push(...compatibleAssignments)
    task.state = 'active'
    task.updatedAt = nowIso
    activatedInWave++
    cameraUpdates.push({
      ...cam,
      status: 'online',
      lifecycleState: 'active',
      failureReason: undefined,
      stateUpdatedAt: nowIso,
      health: {
        ...cam.health,
        lastSeen: nowIso,
        fpsActual: Number(Math.max(1, cam.fps - 0.3).toFixed(1)),
        bitrateMbps: cam.width >= 1920 ? 3.81 : 1.92,
        dropRatePct: 0.2,
        uptime24hPct: 99.6,
        lastError: undefined,
      },
    })
  }

  // 4. Configuring -> Waiting to Activate
  for (const task of job.tasks) {
    if (task.state !== 'configuring') continue
    if (pilotStillRunning && !task.isPilot) continue
    const cam = camMap.get(task.cameraId)
    if (!cam) {
      task.state = 'failed'
      task.reason = 'Camera removed during configuration'
      task.updatedAt = nowIso
      continue
    }

    const rule = ruleMap.get(task.zone.toLowerCase()) ?? defaultZoneRule(task.zone)
    const profile = profileMap.get(rule.profileId) ?? profiles[0]
    task.state = 'waiting_activation'
    task.updatedAt = nowIso
    cameraUpdates.push({
      ...cam,
      lifecycleState: 'waiting_activation',
      profileId: profile.id,
      agentId: rule.agentId,
      stateUpdatedAt: nowIso,
    })
  }

  // 5. Testing -> Configuring (or Failed with reason) via real probe checks
  const testingTasks = job.tasks.filter(t => t.state === 'testing' && (!pilotStillRunning || t.isPilot))
  const probeResults = await Promise.all(
    testingTasks.map(async task => {
      const cam = camMap.get(task.cameraId)
      const res = cam
        ? await services.cameras.testConnection(cam)
        : { ok: false, message: 'Camera record missing' }
      return { task, cam, res }
    }),
  )
  for (const { task, cam, res } of probeResults) {
    task.updatedAt = nowIso
    if (res.ok) {
      task.state = 'configuring'
      task.reason = undefined
      if (cam) {
        cameraUpdates.push({ ...cam, lifecycleState: 'configuring', failureReason: undefined, stateUpdatedAt: nowIso })
      }
    } else {
      task.state = 'failed'
      task.reason = res.message
      if (cam) {
        cameraUpdates.push({
          ...cam,
          status: 'offline',
          lifecycleState: 'failed',
          failureReason: res.message,
          stateUpdatedAt: nowIso,
          health: { ...cam.health, lastError: res.message },
        })
      }
    }
  }

  // 6. Per-Zone Queued -> Testing respecting each zone's concurrencyLimit!
  const byZone = new Map<string, InternalCameraTask[]>()
  for (const task of job.tasks) {
    if (pilotStillRunning && !task.isPilot) continue
    const list = byZone.get(task.zone) ?? []
    list.push(task)
    byZone.set(task.zone, list)
  }
  for (const [zone, tasks] of byZone.entries()) {
    const rule = ruleMap.get(zone.toLowerCase()) ?? defaultZoneRule(zone)
    const activeInZone = tasks.filter(t => t.state === 'testing').length
    const slots = Math.max(1, rule.concurrencyLimit - activeInZone)
    let promoted = 0
    for (const task of tasks) {
      if (promoted >= slots) break
      if (task.state !== 'queued') continue
      task.state = 'testing'
      task.updatedAt = nowIso
      promoted++
      const cam = camMap.get(task.cameraId)
      if (cam) cameraUpdates.push({ ...cam, lifecycleState: 'testing', stateUpdatedAt: nowIso })
    }
  }

  // Batched commits (50/transaction inside service adapter)
  if (cameraUpdates.length > 0) {
    await services.cameras.saveBatch(siteId, cameraUpdates)
  }
  if (newAssignments.length > 0) {
    await services.cameras.saveAssignmentsBatch(siteId, newAssignments)
  }

  const allDone = job.tasks.every(t => t.state === 'active' || t.state === 'failed')
  job.updatedAt = nowIso
  if (allDone) {
    job.status = 'completed'
    const failed = job.tasks.filter(t => t.state === 'failed').length
    const active = job.tasks.length - failed
    job.logs.unshift(`Completed onboarding: ${active} active, ${failed} failed.`)
    saveJob(siteId, job)
    stopTimer(siteId)
    return
  }

  saveJob(siteId, job)
  scheduleStep(siteId, 110)
}

function stopTimer(siteId: string) {
  const id = activeTimers.get(siteId)
  if (id !== undefined) {
    window.clearTimeout(id)
    activeTimers.delete(siteId)
  }
}

function scheduleStep(siteId: string, delayMs = 100) {
  stopTimer(siteId)
  const id = window.setTimeout(() => {
    void runTick(siteId)
  }, delayMs)
  activeTimers.set(siteId, id)
}

export async function startProvisioningJob(
  siteId: string,
  targetCameras: Camera[],
  options: { scheduleMode?: 'immediate' | 'off-hours'; resetExisting?: boolean } = {},
): Promise<ProvisioningSummary> {
  const activeJob = loadJob(siteId)
  if (
    activeJob &&
    !options.resetExisting &&
    (activeJob.status === 'running' || activeJob.status === 'paused' || activeJob.status === 'load_paused' || activeJob.status === 'scheduled')
  ) {
    throw new Error(`A provisioning pipeline (${activeJob.status.replace('_', ' ')}) is already open for this plant.`)
  }
  const nowIso = new Date().toISOString()
  const drafted = targetCameras.map<Camera>(c => ({
    ...c,
    lifecycleState: 'queued',
    failureReason: undefined,
    stateUpdatedAt: nowIso,
  }))

  await services.cameras.saveBatch(siteId, drafted)

  const scheduleMode = options.scheduleMode ?? 'immediate'
  const scheduled = scheduleMode === 'off-hours'
  const job: StoredJob = {
    jobId: `job-${Date.now()}`,
    siteId,
    status: scheduled ? 'scheduled' : 'running',
    scheduleMode,
    pilotOverride: false,
    startedAt: nowIso,
    updatedAt: nowIso,
    tasks: drafted.map((c, idx) => ({
      cameraId: c.id,
      name: c.name,
      zone: c.zone,
      streamUrl: c.streamUrl,
      width: c.width,
      state: 'queued',
      updatedAt: nowIso,
      isPilot: drafted.length > 12 ? idx < 10 : true,
    })),
    logs: [
      scheduled
        ? `Scheduled ${drafted.length}-camera rollout for off-hours maintenance window (queued, waiting for window or manual start).`
        : `Started ${drafted.length}-camera pipeline (${drafted.length > 12 ? '10-camera pilot batch first' : 'single wave'}).`,
    ],
  }

  saveJob(siteId, job)
  if (!scheduled) scheduleStep(siteId, 60)
  return summarizeJob(job, siteId)!
}

export function pauseProvisioningJob(siteId: string) {
  const job = loadJob(siteId)
  if (!job || (job.status !== 'running' && job.status !== 'load_paused')) return
  stopTimer(siteId)
  job.status = 'paused'
  job.updatedAt = new Date().toISOString()
  job.logs.unshift('Pipeline paused by admin.')
  saveJob(siteId, job)
}

export function resumeProvisioningJob(siteId: string, overridePilot = false) {
  const job = loadJob(siteId)
  if (!job) return
  if (overridePilot) job.pilotOverride = true
  job.status = 'running'
  job.updatedAt = new Date().toISOString()
  job.logs.unshift(overridePilot ? 'Pilot gate overridden — continuing full fleet rollout.' : 'Pipeline resumed.')
  saveJob(siteId, job)
  scheduleStep(siteId, 60)
}

export function cancelProvisioningJob(siteId: string) {
  const job = loadJob(siteId)
  if (!job) return
  stopTimer(siteId)
  job.status = 'cancelled'
  job.updatedAt = new Date().toISOString()
  job.logs.unshift('Pipeline cancelled by admin.')
  saveJob(siteId, job)
}

export async function retryFailedCameras(siteId: string, cameraIds?: string[]) {
  const job = loadJob(siteId)
  const latestCameras = await services.cameras.list(siteId)
  const camMap = new Map(latestCameras.map(c => [c.id, c]))

  if (!job) {
    const targets = cameraIds
      ? latestCameras.filter(c => cameraIds.includes(c.id))
      : latestCameras.filter(c => c.status === 'offline' || c.lifecycleState === 'failed')
    if (targets.length > 0) await startProvisioningJob(siteId, targets)
    return
  }

  const nowIso = new Date().toISOString()
  const filterSet = cameraIds ? new Set(cameraIds) : null
  const updatedCams: Camera[] = []
  let retried = 0

  for (const task of job.tasks) {
    if (task.state !== 'failed') continue
    if (filterSet && !filterSet.has(task.cameraId)) continue
    const cam = camMap.get(task.cameraId)
    if (cam) {
      task.name = cam.name
      task.zone = cam.zone
      task.streamUrl = cam.streamUrl
      task.width = cam.width
      updatedCams.push({ ...cam, lifecycleState: 'queued', failureReason: undefined, stateUpdatedAt: nowIso })
    }
    task.state = 'queued'
    task.reason = undefined
    task.updatedAt = nowIso
    retried++
  }

  if (updatedCams.length > 0) await services.cameras.saveBatch(siteId, updatedCams)
  if (retried > 0) {
    job.status = 'running'
    job.updatedAt = nowIso
    job.logs.unshift(`Re-queued ${retried} failed camera${retried > 1 ? 's' : ''} for probe & activation.`)
    saveJob(siteId, job)
    scheduleStep(siteId, 60)
  }
}

export function clearCompletedProvisioningJob(siteId: string) {
  stopTimer(siteId)
  saveJob(siteId, null)
}
