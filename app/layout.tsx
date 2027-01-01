import type { Metadata } from "next"
import { Archivo } from "next/font/google"
import "./globals.css"

const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin", "latin-ext"], axes: ["wdth"] })

export const metadata: Metadata = {
  title: "Weekly songs",
  description: "Three non-electronic and three electronic favorites for every week.",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${archivo.variable} antialiased`}>
      <body>{children}</body>
    </html>
  )
}
