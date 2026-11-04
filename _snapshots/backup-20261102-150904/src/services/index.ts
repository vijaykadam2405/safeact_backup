import { createDemoServices } from './mock'
import type { Services } from './contracts'

/** The one place the data source is chosen. Swap for an HTTP adapter later. */
export const services: Services = createDemoServices()
export type { Services } from './contracts'
