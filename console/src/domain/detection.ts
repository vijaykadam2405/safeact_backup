export interface TimePoint { t: string; count: number }

/** Aggregates only. Nothing here references a stream, address or credential. */
export interface PlantAnalytics {
  siteId: string
  rangeDays: number
  cameras: { total: number; online: number; armed: number }
  activeModels: number
  detections: number
  openAlerts: number
  criticalAlerts: number
  trend: TimePoint[]
  previousTrend: TimePoint[]
  byCategory: { id: string; label: string; count: number }[]
  byCamera: { id: string; label: string; count: number }[]
  byModel: { id: string; label: string; count: number }[]
  bySeverity: { severity: 'critical' | 'warning' | 'info'; count: number }[]
}

export interface AnalyticsQuery { siteId: string; rangeDays: 1 | 7 | 30; moduleId?: string }
