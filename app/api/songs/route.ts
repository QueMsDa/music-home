import { redis } from "@/lib/redis";
import { NextResponse } from "next/server";
import { claveValida } from "@/lib/auth";
import type { Song } from "@/lib/types";

export async function GET(request: Request) {
  if (!claveValida(request.headers.get("x-api-key"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const songs = (await redis.get<Song[]>("songs")) ?? [];
  return NextResponse.json(songs);
}

export async function POST(request: Request) {
  const apiKey = request.headers.get("x-api-key");
  if (!claveValida(apiKey)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const song: Song = await request.json();
  const songs = (await redis.get<Song[]>("songs")) ?? [];

  const exists = songs.find((s) => s.id === song.id);
  if (!exists) {
    await redis.set("songs", [...songs, song]);
  }

  return NextResponse.json({ ok: true });
}

// Cambia los datos editables de una canción; lo demás no se toca.
export async function PATCH(request: Request) {
  if (!claveValida(request.headers.get("x-api-key"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const cambios: Partial<Song> = {};
  for (const campo of ["title", "artist", "album"] as const) {
    const valor = body[campo];
    if (typeof valor === "string" && valor.trim()) cambios[campo] = valor.trim().slice(0, 200);
  }
  if (typeof body.favorite === "boolean") cambios.favorite = body.favorite;
  for (const campo of ["duration", "size"] as const) {
    const valor = body[campo];
    if (typeof valor === "number" && Number.isFinite(valor) && valor > 0) cambios[campo] = valor;
  }

  const songs = (await redis.get<Song[]>("songs")) ?? [];
  const actual = songs.find((s) => s.id === body.id);
  if (!actual) return NextResponse.json({ error: "No existe" }, { status: 404 });

  const song = { ...actual, ...cambios };
  await redis.set("songs", songs.map((s) => (s.id === song.id ? song : s)));
  return NextResponse.json(song);
}

export async function DELETE(request: Request) {
  const apiKey = request.headers.get("x-api-key");
  if (!claveValida(apiKey)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await request.json();
  const songs = (await redis.get<Song[]>("songs")) ?? [];
  await redis.set("songs", songs.filter((s) => s.id !== id));

  return NextResponse.json({ ok: true });
}

