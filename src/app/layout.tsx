import type { Metadata, Viewport } from 'next'
import '@fontsource/barlow/latin-400.css'
import '@fontsource/barlow/latin-500.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import './globals.css'

export const metadata: Metadata = {
  title: 'Gridrush — Corrida Arcade 3D',
  description: 'Escolha seu piloto, domine o drift e dispute três voltas em três circuitos procedurais.'
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0c0e12' }
export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) {
  return <html lang="pt-BR"><body>{children}</body></html>
}
