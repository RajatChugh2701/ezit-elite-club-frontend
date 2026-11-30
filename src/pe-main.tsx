// Entry for the native PE app (Capacitor). Same screens and store as the web PE portal; only the shell differs.
import '@fontsource/inter/300.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/playfair-display/400.css'
import '@fontsource/playfair-display/400-italic.css'
import '@fontsource/playfair-display/500.css'
import '@fontsource/playfair-display/600.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { App as NativeApp } from '@capacitor/app'
import { SplashScreen } from '@capacitor/splash-screen'
import { StatusBar, Style } from '@capacitor/status-bar'
import { StoreProvider } from './data/store'
import { UIProvider } from './components/ui'
import { peRoutes } from './pages/pe/peRoutes'
import './index.css'

document.documentElement.classList.add('pe-app')

if (Capacitor.isNativePlatform()) {
  // Status bar icons follow the in-app theme (dark/light toggle).
  const syncBar = () => {
    const light = document.documentElement.dataset.theme === 'light'
    StatusBar.setStyle({ style: light ? Style.Light : Style.Dark }).catch(() => {})
    StatusBar.setBackgroundColor({ color: light ? '#f3f6f6' : '#07080b' }).catch(() => {})
  }
  syncBar()
  new MutationObserver(syncBar).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

  // Android back: close the top dialog/sheet first, then go back, then leave the app.
  NativeApp.addListener('backButton', ({ canGoBack }) => {
    if (document.querySelector('[role="dialog"]')) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    else if (canGoBack && !['/pe', '/pe/login'].includes(location.pathname)) history.back()
    else NativeApp.exitApp()
  })
  setTimeout(() => SplashScreen.hide().catch(() => {}), 300)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <StoreProvider>
        <UIProvider>
          <Routes>
            {peRoutes}
            <Route path="*" element={<Navigate to="/pe" replace />} />
          </Routes>
        </UIProvider>
      </StoreProvider>
    </BrowserRouter>
  </StrictMode>,
)
