import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "./globals.css";
import { appUrl } from "@/lib/app-url";

const APP_URL = appUrl();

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
  icons: { icon: "/favicon.ico", apple: "/brand/apple-touch-icon.png" },
  openGraph: {
    type: "website",
    locale: "fr_CM",
    siteName: "APECOV",
    images: [{ url: "/brand/logo-512.png", width: 512, height: 512, alt: "Logo APECOV" }],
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
    <html lang="fr" data-theme={theme} className="h-full antialiased">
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
