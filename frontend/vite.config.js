import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Dedicated ports so QP Portal never collides with other projects running
// on this machine. Override with QP_FRONTEND_PORT / QP_BACKEND_PORT if needed.
const FRONTEND_PORT = Number(process.env.QP_FRONTEND_PORT || 5182)
const BACKEND = `http://127.0.0.1:${process.env.QP_BACKEND_PORT || 8012}`

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: FRONTEND_PORT,
    strictPort: true, // fail loudly instead of silently moving to another project's port
    proxy: {
      '/api': { target: BACKEND, changeOrigin: true, secure: false },
    },
  },
})
