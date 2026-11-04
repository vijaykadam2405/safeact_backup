import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // '/src' is resolved from the project root by Vite, so this needs no node types.
  resolve: { alias: { '@': '/src' } },
  server: { host: true, port: 5000 },
})
