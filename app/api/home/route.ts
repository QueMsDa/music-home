import { redis } from "@/lib/redis";
import { NextResponse } from "next/server";
import { claveValida } from "@/lib/auth";
import { LLEGADA } from "@/lib/llegada";
import type { Llegada } from "@/lib/types";

const permitido = (r: Request) => claveValida(r.headers.get("x-api-key"));
const no = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });

export async function GET(request: Request) {
  if (!permitido(request)) return no();
  return NextResponse.json({ ...LLEGADA, ...(await redis.get<Llegada>("arrival")) });
}

export async function PUT(request: Request) {
  if (!permitido(request)) return no();
  const b = await request.json().catch(() => ({}));
  const hora = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 23;
  if (
    typeof b.active !== "boolean" || typeof b.source !== "string" || b.source.length > 64 ||
    !hora(b.from) || !hora(b.to) || typeof b.volume !== "number" || !(b.volume >= 0 && b.volume <= 1)
  )
    return NextResponse.json({ error: "Ajustes no válidos" }, { status: 400 });
  const nuevo: Llegada = { active: b.active, source: b.source, from: b.from, to: b.to, volume: b.volume };
  await redis.set("arrival", nuevo);
  return NextResponse.json(nuevo);
}
