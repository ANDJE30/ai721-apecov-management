import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import localFont from "next/font/local";
import "./globals.css";
import { appUrl } from "@/lib/app-url";

const APP_URL = appUrl();

// Polices auto-hébergées (sous-ensemble latin, accents et « œ » compris), préchargées par Next.
const inter = localFont({ src: "./fonts/inter-latin-wght.woff2", weight: "100 900", display: "swap", variable: "--font-inter", preload: true });
const jakarta = localFont({ src: "./fonts/jakarta-latin-wght.woff2", weight: "200 800", display: "swap", variable: "--font-jakarta", preload: true });

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: "APECOV · Association du Personnel du Collège Vogt",
    template: "%s · APECOV",
  },
  description:
    "Site officiel et plateforme de gestion de l'APECOV, association du personnel du Collège François-Xavier Vogt de Yaoundé : statuts, règlement intérieur, cotisations, solidarité et vie associative.",
  applicationName: "APECOV",
  manifest: "/manifest.webmanifest",
  keywords: ["APECOV", "Collège Vogt", "Collège François-Xavier Vogt", "association du personnel", "Yaoundé", "Cameroun", "statuts", "règlement intérieur"],
  authors: [{ name: "APECOV" }],
  creator: "AI721 · Per ardua, ad astra",
  publisher: "APECOV",
  openGraph: {
    type: "website",
    locale: "fr_CM",
    siteName: "APECOV",
    title: "APECOV · Association du Personnel du Collège Vogt",
    description:
      "Statuts, règlement intérieur, actualités et espace de gestion de l'association du personnel du Collège François-Xavier Vogt de Yaoundé.",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "APECOV · Association du Personnel du Collège Vogt",
    description: "Statuts, règlement intérieur, actualités et espace de gestion de l'APECOV, Yaoundé.",
  },
  robots: { index: true, follow: true },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#1b2a6b" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1020" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("apecov_theme")?.value === "dark" ? "dark" : "light";
  return (
    <html lang="fr" data-theme={theme} className={`${inter.variable} ${jakarta.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a
          href="#contenu"
          className="sr-only z-50 rounded-lg bg-brand-800 px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Aller au contenu
        </a>
        {children}
      </body>
    </html>
  );
}
