import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Agent-UI Protocols Demo',
  description: 'Demonstrating AG-UI, A2UI, and MCP-UI protocols',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen">{children}</body>
    </html>
  )
}
