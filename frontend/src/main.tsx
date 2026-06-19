import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import ErrorBoundary from './components/ErrorBoundary'

console.log('🚀 Raw Chisel App starting...')

const rootElement = document.getElementById('root')

if (!rootElement) {
  console.error('❌ Root element not found!')
  throw new Error('Root element not found')
}

console.log('✅ Root element found, rendering app...')

try {
  createRoot(rootElement).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  )
  console.log('✅ App rendered successfully!')
} catch (error) {
  console.error('❌ Error rendering app:', error)
  rootElement.innerHTML = `
    <div style="padding: 2rem; color: #fff; background: #000; min-height: 100vh;">
      <h1 style="color: #dc2626;">✂️ Error Loading Raw Chisel</h1>
      <p>${error instanceof Error ? error.message : 'Unknown error'}</p>
      <pre style="background: #1a1a1a; padding: 1rem; border-radius: 6px; overflow: auto;">
        ${error instanceof Error ? error.stack : String(error)}
      </pre>
    </div>
  `
}
