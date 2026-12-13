import { Capacitor } from '@capacitor/core'

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result ?? '')
      resolve(result.slice(result.indexOf(',') + 1))
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

function textToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

/**
 * Save a generated file. In a browser this is a normal download. Inside the
 * Android app the WebView has no download manager, so the file is written to
 * the app cache and opened in the system share sheet (save to Drive, WhatsApp,
 * Files, etc.).
 */
export async function saveFile(
  name: string,
  data: Blob | string,
  mime = 'application/octet-stream',
): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    const blob = typeof data === 'string' ? new Blob([data], { type: mime }) : data
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
    return
  }

  const [{ Filesystem, Directory }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ])

  const base64 =
    typeof data === 'string' ? textToBase64(data) : await blobToBase64(data)

  const written = await Filesystem.writeFile({
    path: name,
    data: base64,
    directory: Directory.Cache,
    recursive: true,
  })

  await Share.share({
    title: name,
    text: name,
    url: written.uri,
    dialogTitle: 'Save or share this file',
  })
}
