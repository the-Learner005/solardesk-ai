import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from '@/App'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { applyLanguage } from '@/i18n'
import { AuthProvider } from '@/lib/auth-provider'
import './index.css'

applyLanguage()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <TooltipProvider>
        <App />
        <Toaster theme="light" position="top-center" richColors />
      </TooltipProvider>
    </AuthProvider>
  </StrictMode>,
)
