import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { AppErrorBoundary } from './components/AppErrorBoundary'
import { Notifications } from './components/Notifications'
import { App } from './App'
import { AppProviders } from './app/providers'
import './styles/tokens.css'
import './styles/app.css'
import './styles/fleet.css'
import './styles/floor.css'
import './styles/review.css'
import './styles/foundation.css'
import './styles/platform.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Notifications />
      <AppErrorBoundary><AppProviders><App /></AppProviders></AppErrorBoundary>
    </BrowserRouter>
  </StrictMode>,
)
