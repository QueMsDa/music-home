import { redis } from "@/lib/redis";
import { NextResponse } from "next/server";
import { claveValida } from "@/lib/auth";
import { barajar } from "@/lib/formato";
import { elegir, enHorario, horaPeru, LLEGADA } from "@/lib/llegada";
import { ordenDeCola, ponerOrden } from "@/lib/orden";
import type { Lista, Llegada, Song } from "@/lib/types";

// Lo llama el programa de casa cuando el teléfono llega.
export async function GET(request: Request) {
  const clave = request.headers.get("x-api-key") ?? new URL(request.url).searchParams.get("key");
  if (!claveValida(clave)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const a: Llegada = { ...LLEGADA, ...(await redis.get<Llegada>("arrival")) };
  const nada = (reason: string) => NextResponse.json({ ok: false, reason });
  if (!a.active) return nada("Desactivado");
  if (!enHorario(horaPeru(), a.from, a.to)) return nada("Fuera de horario");

  const songs = (await redis.get<Song[]>("songs")) ?? [];
  const lista = ["todas", "favoritas"].includes(a.source) ? null : await redis.hget<Lista>("lists", a.source);
  const elegidas = elegir(songs, a.source, lista?.songs);
  if (!elegidas.length) return nada("No hay canciones para poner");

  const cola = barajar(elegidas);
  await ponerOrden(ordenDeCola(cola, 0, a.volume));
  return NextResponse.json({ ok: true, playing: { title: cola[0].title, artist: cola[0].artist }, totalSongs: cola.length });
}
