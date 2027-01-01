import type { Metadata } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "Weekly songs",
  description: "Six favorite songs for every week.",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="antialiased">
      <body>{children}</body>
    </html>
  )
}
