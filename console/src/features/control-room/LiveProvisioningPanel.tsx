import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Cpu, Pause, Play, RefreshCw, Server, Wrench, X } from 'lucide-react'
import { SITE_AGENTS } from '@/domain/provisioning'
import { Panel, Tag } from '@/components/primitives'
import {
  cancelProvisioningJob,
  clearCompletedProvisioningJob,
  pauseProvisioningJob,
  resumeProvisioningJob,
  retryFailedCameras,
  subscribeProvisioning,
  type ProvisioningSummary,
} from './provisioningEngine'

function formatEta(seconds: number): string {
  if (seconds <= 0) return 'Done'
  if (seconds < 60) return `${seconds}s`
  const mins = Math.ceil(seconds / 60)
  return `~${mins} min`
}

export function LiveProvisioningPanel({
  siteId,
  onFixCamera,
}: {
  siteId: string
  onFixCamera?: (cameraId: string) => void
}) {
  const [summary, setSummary] = useState<ProvisioningSummary | null>(null)
  const [showFailed, setShowFailed] = useState(true)

  useEffect(() => subscribeProvisioning(siteId, setSummary), [siteId])

  if (!summary) return null

  const agentName = (agentId: string) => SITE_AGENTS.find(a => a.id === agentId)?.name ?? 'Central Server'
  const isRunning = summary.status === 'running' || summary.status === 'load_paused'
  const loadTone =
    summary.systemLoad.status === 'Load Guard Paused'
      ? 'crit'
      : summary.systemLoad.status === 'Throttling'
      ? 'warn'
      : 'ok'

  return (
    <Panel
      title="Provisioning & Rollout Status"
      hint={`Job ${summary.jobId} · ${summary.scheduleMode === 'off-hours' ? 'Maintenance Window' : 'Immediate Rollout'}`}
    >
      <div className="cr-job-shell">
        {/* Overall Progress + Controls */}
        <div className="cr-job-top">
          <div className="cr-job-overall">
            <div className="cr-job-headline">
              <strong>
                Overall: <span className="num">{summary.done} / {summary.total}</span> done (<span className="num">{summary.pct}%</span>)
              </strong>
              <span className="cr-job-eta num">
                {isRunning ? `ETA ${formatEta(summary.etaSeconds)}` : summary.status.replace('_', ' ')}
              </span>
              {summary.pilotSize > 0 && (
                <Tag kind={summary.pilotPhase === 'halted' ? 'unlicensed' : summary.pilotPhase === 'passed' ? 'ready' : 'degraded'}>
                  Pilot {summary.pilotDone + summary.pilotFailed}/{summary.pilotSize}{' '}
                  {summary.pilotPhase === 'halted' ? 'halted' : summary.pilotPhase === 'passed' ? 'healthy' : 'testing'}
                </Tag>
              )}
            </div>
            <div className="cr-job-bar">
              <i style={{ width: `${summary.pct}%` }} />
            </div>
          </div>

          <div className="cr-job-controls">
            {summary.pilotPhase === 'halted' && summary.status === 'paused' && (
              <button
                type="button"
                className="btn"
                onClick={() => resumeProvisioningJob(siteId, true)}
              >
                <Play size={13} aria-hidden="true" /> Continue past pilot
              </button>
            )}
            {isRunning && (
              <button type="button" className="btn ghost" onClick={() => pauseProvisioningJob(siteId)}>
                <Pause size={13} aria-hidden="true" /> Pause
              </button>
            )}
            {(summary.status === 'paused' || summary.status === 'scheduled') && summary.pilotPhase !== 'halted' && (
              <button type="button" className="btn" onClick={() => resumeProvisioningJob(siteId)}>
                <Play size={13} aria-hidden="true" /> {summary.status === 'scheduled' ? 'Start now' : 'Resume'}
              </button>
            )}
            {(isRunning || summary.status === 'paused') && (
              <button type="button" className="btn ghost" onClick={() => cancelProvisioningJob(siteId)}>
                <X size={13} aria-hidden="true" /> Cancel
              </button>
            )}
            {summary.failedItems.length > 0 && !isRunning && (
              <button type="button" className="btn" onClick={() => void retryFailedCameras(siteId)}>
                <RefreshCw size={13} aria-hidden="true" /> Retry failed ({summary.failedItems.length})
              </button>
            )}
            {!isRunning && (
              <button
                type="button"
                className="cr-icon-btn"
                onClick={() => clearCompletedProvisioningJob(siteId)}
                title="Dismiss summary"
                aria-label="Dismiss provisioning summary"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Pipeline State Counters */}
        <div className="cr-state-strip" role="group" aria-label="Pipeline states">
          <div className="cr-state-pill ok"><span>Active</span><strong className="num">{summary.counts.active}</strong></div>
          <div className="cr-state-pill"><span>Waiting Wave</span><strong className="num">{summary.counts.waiting_activation}</strong></div>
          <div className="cr-state-pill"><span>Configuring</span><strong className="num">{summary.counts.configuring}</strong></div>
          <div className="cr-state-pill"><span>Testing</span><strong className="num">{summary.counts.testing}</strong></div>
          <div className="cr-state-pill"><span>Queued</span><strong className="num">{summary.counts.queued}</strong></div>
          <div className={`cr-state-pill ${summary.counts.failed > 0 ? 'crit' : ''}`}>
            <span>Failed</span><strong className="num">{summary.counts.failed}</strong>
          </div>
        </div>

        {/* Location-Aware Per-Zone Queues */}
        <div className="cr-zone-progress-grid">
          {summary.zones.map(z => {
            const zPct = z.total ? Math.round((z.done / z.total) * 100) : 0
            const complete = z.done === z.total && z.failed === 0
            return (
              <div key={z.zone} className="cr-zone-card">
                <div className="cr-zone-card-head">
                  <strong>{z.zone}</strong>
                  <span className="num">
                    {z.done}/{z.total}
                    {z.failed > 0 ? ` · ${z.failed} failed` : complete ? ' · Complete' : ` · ${z.testing + z.configuring} busy`}
                  </span>
                </div>
                <div className="cr-job-bar cr-zone-bar">
                  <i className={z.failed > 0 && complete ? 'warn' : ''} style={{ width: `${zPct}%` }} />
                </div>
                <div className="cr-zone-card-meta">
                  <span>{z.profileName}</span>
                  <span><Server size={11} aria-hidden="true" /> {agentName(z.agentId)} · {z.concurrencyLimit}/zone</span>
                </div>
              </div>
            )
          })}
        </div>

        {/* System Load & Adaptive Guard Strip */}
        <div className={`cr-load-guard tone-${loadTone}`}>
          <div className="cr-load-metrics">
            <Cpu size={14} aria-hidden="true" />
            <span>System Load:</span>
            <strong className="num">CPU {summary.systemLoad.cpuPct}%</strong>
            <span>·</span>
            <strong className="num">GPU {summary.systemLoad.gpuPct}%</strong>
            <span>·</span>
            <strong className="num">Network {summary.systemLoad.networkPct}%</strong>
            <Tag kind={loadTone === 'ok' ? 'ready' : loadTone === 'warn' ? 'degraded' : 'unlicensed'}>
              {summary.systemLoad.status}
            </Tag>
          </div>
          {summary.systemLoad.recommendedNodes > 1 && (
            <div className="cr-shard-note">
              <CheckCircle2 size={13} aria-hidden="true" />
              <span>Scale estimate: <strong>{summary.systemLoad.recommendedNodes} × DGX Spark GB10</strong> nodes recommended for full fleet concurrency</span>
            </div>
          )}
        </div>

        {/* Failed Cameras & Instant Fix/Retry List */}
        {summary.failedItems.length > 0 && (
          <div className="cr-failed-box">
            <button
              type="button"
              className="cr-failed-toggle"
              onClick={() => setShowFailed(prev => !prev)}
            >
              <AlertTriangle size={14} aria-hidden="true" />
              <span>Failed Cameras ({summary.failedItems.length})</span>
              <small>{showFailed ? 'Hide' : 'Show'}</small>
            </button>

            {showFailed && (
              <div className="tblwrap cr-failed-table">
                <table>
                  <thead>
                    <tr>
                      <th>Camera</th>
                      <th>Zone</th>
                      <th>Failure Reason</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.failedItems.slice(0, 50).map(item => (
                      <tr key={item.cameraId}>
                        <td>
                          <strong>{item.cameraId}</strong> {item.name}
                          <small className="cr-cell-sub num">{item.streamUrl}</small>
                        </td>
                        <td>{item.zone}</td>
                        <td className="cr-fail-reason">{item.reason}</td>
                        <td className="row-actions">
                          {onFixCamera && (
                            <button
                              type="button"
                              className="linkbtn"
                              onClick={() => onFixCamera(item.cameraId)}
                            >
                              <Wrench size={12} aria-hidden="true" /> Fix &amp; Retry
                            </button>
                          )}
                          <button
                            type="button"
                            className="linkbtn"
                            onClick={() => void retryFailedCameras(siteId, [item.cameraId])}
                          >
                            <RefreshCw size={12} aria-hidden="true" /> Retry
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {summary.failedItems.length > 50 && (
                  <p className="note cr-more-failed">Showing first 50 of {summary.failedItems.length} failed cameras. Use Health &amp; Diagnostics → Failed filter for the full list.</p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </Panel>
  )
}
