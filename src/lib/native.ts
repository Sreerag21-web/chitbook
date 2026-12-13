import { Capacitor } from '@capacitor/core'

/**
 * Small Android-only touches. Runs as a no-op in the browser/PWA.
 */
export async function initNative(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return

  const [{ App }, { StatusBar, Style }] = await Promise.all([
    import('@capacitor/app'),
    import('@capacitor/status-bar'),
  ])

  try {
    // Light background (white header) needs dark status-bar icons.
    await StatusBar.setStyle({ style: Style.Light })
  } catch {
    // Older Android versions can ignore the status bar colour.
  }

  App.addListener('backButton', () => {
    const hash = window.location.hash
    if (hash && hash !== '#/' && hash !== '#') {
      window.history.back()
    } else {
      void App.exitApp()
    }
  })
}
