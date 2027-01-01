import type { Lista, Song } from "./types";

// Melodías generadas para la demostración: no son canciones de nadie.
const pistas: [string, string, string, number][] = [
  ["lluvia-en-saphy", "Lluvia en Saphy", "Piano de prueba", 40],
  ["tren-al-valle", "Tren al valle", "Cuerdas de prueba", 37],
  ["cielo-de-altura", "Cielo de altura", "Campanas de prueba", 32],
  ["feria-del-domingo", "Feria del domingo", "Cuerdas de prueba", 42],
];

export const cancionesDemo: Song[] = pistas.map(([archivo, title, artist, duration], i) => ({
  id: `demo-${archivo}`,
  title,
  artist,
  album: "Demostración",
  url: `/demo/${archivo}.mp3`,
  contentType: "audio/mpeg",
  size: 0,
  uploadedAt: new Date(Date.UTC(2027, 0, 1, 0, i)).toISOString(),
  duration,
  favorite: i === 0,
}));

export const listasDemo: Lista[] = [
  { id: "demo-estudiar", name: "Para estudiar", songs: ["demo-cielo-de-altura", "demo-lluvia-en-saphy"] },
];
