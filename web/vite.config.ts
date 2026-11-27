import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// En local el front llama a /api y Vite lo reenvía a Spring (sin CORS)
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:8080' } },
})
