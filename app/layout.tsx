import type { Metadata, Viewport } from 'next'
import { SwRegister } from './sw-register'
import './globals.css'

export const metadata: Metadata = {
  title: 'Hesap Makinesi',
  description: 'Hesap makinesi + custom.',
  applicationName: 'Hesap Makinesi',
  appleWebApp: {
    capable: true,
    title: 'Hesap',
    statusBarStyle: 'black-translucent',
  },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: '/icon-light-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#0b0d10',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="tr">
      <body>
        {children}
        <SwRegister />
      </body>
    </html>
  )
}
