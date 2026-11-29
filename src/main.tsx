import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { AuthProvider } from './auth/AuthProvider.tsx'
import { AuthGate } from './auth/AuthGate.tsx'
import { LegacyAuditPage } from './components/LegacyAuditPage.tsx'

const legacyAuditRequested = import.meta.env.DEV && new URLSearchParams(window.location.search).get('legacy-audit') === '1'

if (legacyAuditRequested) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode><LegacyAuditPage onClose={() => { window.location.href = window.location.pathname }} /></StrictMode>,
  )
} else {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <AuthProvider>
        <AuthGate />
      </AuthProvider>
    </StrictMode>,
  )
}
