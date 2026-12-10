import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { APP_NAME } from "@/lib/app-config";

// Fontes dentro do projeto (pacotes @fontsource): o build não depende de baixar nada do Google.
const playfair = localFont({
  src: [
    { path: "../../node_modules/@fontsource-variable/playfair-display/files/playfair-display-latin-wght-normal.woff2", style: "normal", weight: "400 900" },
    { path: "../../node_modules/@fontsource-variable/playfair-display/files/playfair-display-latin-wght-italic.woff2", style: "italic", weight: "400 900" },
  ],
  variable: "--font-playfair",
  display: "swap",
});
const lora = localFont({
  src: [
    { path: "../../node_modules/@fontsource-variable/lora/files/lora-latin-wght-normal.woff2", style: "normal", weight: "400 700" },
    { path: "../../node_modules/@fontsource-variable/lora/files/lora-latin-wght-italic.woff2", style: "italic", weight: "400 700" },
  ],
  variable: "--font-lora-src",
  display: "swap",
});
const montserrat = localFont({
  src: [{ path: "../../node_modules/@fontsource-variable/montserrat/files/montserrat-latin-wght-normal.woff2", style: "normal", weight: "100 900" }],
  variable: "--font-montserrat",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: "Gestão operacional de tarefas para BPO Financeiro",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${montserrat.variable} ${playfair.variable} ${lora.variable}`}>
      <body>{children}</body>
    </html>
  );
}
