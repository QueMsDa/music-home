import { redis } from "@/lib/redis";
import { NextResponse } from "next/server";
import { claveValida } from "@/lib/auth";
import { barajar } from "@/lib/formato";
import { ordenDeCola, ponerOrden } from "@/lib/orden";
import type { Song, Command } from "@/lib/types";

// GET /api/trigger/action?key=SECRET&do=play|pause|stop|next|prev|shuffle
// Llamado por IFTTT cuando Google Home recibe un comando de voz
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const key = searchParams.get("key");
  const action = searchParams.get("do") ?? "shuffle";

  if (!claveValida(key)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const songs = (await redis.get<Song[]>("songs")) ?? [];

  let orden: Omit<Command, "timestamp">;

  if (action === "play" || action === "shuffle") {
    if (songs.length === 0) {
      return NextResponse.json({ ok: false, reason: "Sin canciones" });
    }
    orden = ordenDeCola(barajar(songs));
  } else if (action === "pause") {
    orden = { action: "pause" };
  } else if (action === "resume") {
    orden = { action: "resume" };
  } else if (action === "stop") {
    orden = { action: "stop" };
  } else if (action === "next" || action === "prev") {
    // El programa de casa avanza solo: la posición real está en queue_state.
    const estado = await redis.get<{ queue: Song[]; queueIndex: number }>("queue_state");
    const queue = estado?.queue?.length ? estado.queue : songs;
    if (!queue.length) return NextResponse.json({ ok: false, reason: "Sin canciones" });
    const paso = action === "next" ? 1 : -1;
    orden = ordenDeCola(queue, ((estado?.queueIndex ?? 0) + paso + queue.length) % queue.length);
  } else {
    return NextResponse.json({ error: "Acción desconocida" }, { status: 400 });
  }

  await ponerOrden(orden);
  return NextResponse.json({ ok: true, action });
}
