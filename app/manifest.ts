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
    icons: [{ src: "/icono.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
