/**
 * Layout raiz do Garden: idioma, título, fundo e o tema (claro ou escuro).
 */
import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Garden", template: "%s | Garden" },
  description: "CRM de prospecção da MIDIE",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

// Aplica o tema antes da primeira pintura, para a tela não piscar clara
// quando a escolha é o escuro. Sem escolha salva, segue o aparelho.
const SCRIPT_TEMA = `(function(){try{
  var t = localStorage.getItem("garden:tema");
  var escuro = t === "escuro" || (t !== "claro" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", escuro);
}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body className="bg-ground text-ink min-h-dvh antialiased">{children}</body>
    </html>
  );
}
