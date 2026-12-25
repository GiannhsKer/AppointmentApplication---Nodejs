import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ command, isPreview }) => ({
  plugins: [react()],
  // GitHub Pages serves the site under the repository name, with the same capitals.
  // With a custom domain, change this to '/'. The dev server always uses '/'.
  base: command === 'build' || isPreview ? '/rawchisel-booking/' : '/',
}))
