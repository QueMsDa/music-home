import { redis } from "@/lib/redis";
import { NextResponse } from "next/server";
import { claveValida } from "@/lib/auth";
import { ponerOrden } from "@/lib/orden";
import type { Command } from "@/lib/types";

// Con ?since=hora solo responde si hay una orden más nueva.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (!claveValida(request.headers.get("x-api-key") ?? searchParams.get("key"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const desde = Number(searchParams.get("since"));
  if (desde && ((await redis.get<number>("command_ts")) ?? 0) <= desde) return NextResponse.json(null);
  return NextResponse.json((await redis.get<Command>("command")) ?? null);
}

export async function POST(request: Request) {
  if (!claveValida(request.headers.get("x-api-key"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body: Partial<Command> = await request.json();
  const timestamp = await ponerOrden({ ...body, action: body.action ?? "play" });
  return NextResponse.json({ ok: true, timestamp });
}
