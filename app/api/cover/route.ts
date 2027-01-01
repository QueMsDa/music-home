import { put } from "@vercel/blob";
import { redis } from "@/lib/redis";
import { NextResponse } from "next/server";
import { claveValida } from "@/lib/auth";
import type { Song } from "@/lib/types";

const MAXIMO = 500 * 1024;

// Recibe la carátula ya reducida a JPEG por el navegador.
export async function POST(request: Request) {
  if (!claveValida(request.headers.get("x-api-key"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const id = new URL(request.url).searchParams.get("id");
  const existe = ((await redis.get<Song[]>("songs")) ?? []).some((s) => s.id === id);
  if (!existe) return NextResponse.json({ error: "No existe" }, { status: 404 });

  const imagen = Buffer.from(await request.arrayBuffer());
  if (imagen.length > MAXIMO || imagen[0] !== 0xff || imagen[1] !== 0xd8) {
    return NextResponse.json({ error: "Imagen no válida" }, { status: 400 });
  }
  const { url } = await put(`caratulas/${crypto.randomUUID()}.jpg`, imagen, {
    access: "public",
    contentType: "image/jpeg",
  });

  // Se vuelve a leer: la lista pudo cambiar mientras se guardaba la imagen.
  const songs = (await redis.get<Song[]>("songs")) ?? [];
  const song = songs.find((s) => s.id === id);
  if (!song) return NextResponse.json({ error: "No existe" }, { status: 404 });
  song.cover = url;
  await redis.set("songs", songs);
  return NextResponse.json(song);
}
