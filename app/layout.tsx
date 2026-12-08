import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { THEME_INIT_SCRIPT } from "@/lib/ui/theme";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title:
    "CEP Circuit Breaker — failover, rate limiting e observabilidade entre APIs de CEP",
  description:
    "Demonstração interativa de circuit breaker, failover, rate limiting e normalização de respostas entre OpenCEP, ViaCEP e BrasilAPI.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // O script do <head> escreve data-theme antes da hidratação; o aviso é esperado.
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable} antialiased`}
    >
      <head>
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: script fixo, sem dado de usuário; precisa rodar antes da pintura para o tema não piscar.
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
      </head>
      <body className="font-sans">{children}</body>
    </html>
  );
}
