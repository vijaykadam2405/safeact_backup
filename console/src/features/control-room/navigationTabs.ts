import { Activity, Camera, LayoutGrid, SlidersHorizontal } from 'lucide-react'

export const controlTabs = [
  { id: 'live', label: 'Live Wall', icon: LayoutGrid },
  { id: 'cameras', label: 'Cameras', icon: Camera },
  { id: 'models', label: 'Models & Detections', icon: SlidersHorizontal },
  { id: 'health', label: 'Health & Diagnostics', icon: Activity },
] as const
