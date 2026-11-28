/**
 * Layout raiz do Garden: idioma, título e o fundo da página.
 */
import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Garden",
  description: "CRM de prospecção da MIDIE",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="bg-ground text-ink min-h-dvh antialiased">{children}</body>
    </html>
  );
}
