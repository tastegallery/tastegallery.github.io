import type { Metadata, Viewport } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "Weekly songs",
  description: "Six favorite songs for every week.",
}

export const viewport: Viewport = { viewportFit: "cover", themeColor: "#ffffff" }

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="antialiased">
      <body>{children}</body>
    </html>
  )
}
