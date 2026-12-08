/// <reference types="vite/client" />

// Vite exposes these settings to the browser at build time.
export const GOOGLE_MAPS_BROWSER_KEY = import.meta.env?.VITE_GOOGLE_MAPS_API_KEY?.trim()
export const DEMO_ONLY = import.meta.env.MODE === 'demo'
export const API_BASE_URL = DEMO_ONLY ? '' : (import.meta.env?.VITE_SAFEACT_API_URL ?? '')
  .trim().replace(/\/+$/, '').replace(/\/api$/i, '')
