import { IS_BACKEND_ENABLED } from './api/config'
import { createApiCameraService } from './api/cameras'
import { createDemoServices } from './mock'
import type { Services } from './contracts'

const demo = createDemoServices()

/** The one place the data source is chosen. Uses the HTTP camera adapter when VITE_SAFEACT_API_URL is set. */
export const services: Services = IS_BACKEND_ENABLED
  ? {
      ...demo,
      source: 'api',
      cameras: createApiCameraService(),
    }
  : demo

export type { Services } from './contracts'
