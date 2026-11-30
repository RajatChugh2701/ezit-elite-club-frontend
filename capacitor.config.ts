import type { CapacitorConfig } from '@capacitor/cli'

// Native wrapper for the Personal Executive app. Build the web bundle with `npm run build:app` (→ dist-pe).
const config: CapacitorConfig = {
  appId: 'com.ezitelite.pe',
  appName: 'EZIT ELITE PE',
  webDir: 'dist-pe',
  backgroundColor: '#07080B',
  plugins: {
    SplashScreen: { launchAutoHide: false, backgroundColor: '#07080B', showSpinner: false },
  },
}

export default config
