import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "APECOV · Association du Personnel du Collège Vogt",
    short_name: "APECOV",
    description: "Gestion de l'association du personnel du Collège François-Xavier Vogt",
    start_url: "/espace",
    scope: "/",
    display: "standalone",
    background_color: "#f6f7fb",
    theme_color: "#1b2a6b",
    lang: "fr",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
