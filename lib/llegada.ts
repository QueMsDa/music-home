import type { Llegada, Song } from "./types";

// Qué pasa cuando el teléfono llega a casa.
export const LLEGADA: Llegada = { active: true, source: "todas", from: 7, to: 22, volume: 0.3 };

export function horaPeru(ahora = new Date()) {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Lima", hour: "numeric", hourCycle: "h23" }).format(ahora));
}

// Acepta horarios que cruzan la medianoche (de 18 a 2). Si son iguales, vale todo el día.
export const enHorario = (h: number, from: number, to: number) =>
  from === to || (from < to ? h >= from && h < to : h >= from || h < to);

export const elegir = (songs: Song[], source: string, lista?: string[]) =>
  source === "todas" ? songs : source === "favoritas" ? songs.filter((s) => s.favorite) : songs.filter((s) => lista?.includes(s.id));
