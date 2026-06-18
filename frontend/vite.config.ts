import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Proxy API calls to the backend so the browser hits one origin (no CORS).
  server: { proxy: { '/sale': 'http://localhost:3000' } },
})
