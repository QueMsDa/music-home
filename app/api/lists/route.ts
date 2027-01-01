import { redis } from "@/lib/redis";
import { NextResponse } from "next/server";
import { claveValida } from "@/lib/auth";
import type { Lista } from "@/lib/types";

// Cada lista es un campo aparte: guardar una no pisa las demás.
const CLAVE = "lists";
const prohibido = (r: Request) =>
  claveValida(r.headers.get("x-api-key")) ? null : NextResponse.json({ error: "Unauthorized" }, { status: 401 });

export async function GET(request: Request) {
  const no = prohibido(request);
  if (no) return no;
  const todas = (await redis.hgetall<Record<string, Lista>>(CLAVE)) ?? {};
  return NextResponse.json(Object.values(todas).sort((a, b) => a.name.localeCompare(b.name, "es")));
}

export async function PUT(request: Request) {
  const no = prohibido(request);
  if (no) return no;
  const { id, name, songs } = await request.json().catch(() => ({}));
  const valida =
    typeof id === "string" && /^[\w-]{1,64}$/.test(id) &&
    typeof name === "string" && name.trim() &&
    Array.isArray(songs) && songs.length <= 5000 && songs.every((s) => typeof s === "string");
  if (!valida) return NextResponse.json({ error: "Lista no válida" }, { status: 400 });

  const lista: Lista = { id, name: name.trim().slice(0, 60), songs: [...new Set<string>(songs)] };
  await redis.hset(CLAVE, { [id]: lista });
  return NextResponse.json(lista);
}

export async function DELETE(request: Request) {
  const no = prohibido(request);
  if (no) return no;
  const { id } = await request.json().catch(() => ({}));
  if (typeof id !== "string") return NextResponse.json({ error: "Falta el id" }, { status: 400 });
  await redis.hdel(CLAVE, id);
  return NextResponse.json({ ok: true });
}
