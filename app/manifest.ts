import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MusicHome",
    short_name: "MusicHome",
    description: "Tu música en este dispositivo o en Google Home",
    start_url: "/",
    display: "standalone",
    background_color: "#10151c",
    theme_color: "#10151c",
    icons: [
      { src: "/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icono.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
