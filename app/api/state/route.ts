import { redis } from "@/lib/redis";
import { NextResponse } from "next/server";
import { claveValida } from "@/lib/auth";
import type { Song } from "@/lib/types";

interface QueueState {
  queue: Song[];
  queueIndex: number;
  timestamp: number;
}

// Bridge saves current queue state so it can restore on restart
export async function POST(request: Request) {
  const apiKey = request.headers.get("x-api-key");
  if (!claveValida(apiKey)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body: Omit<QueueState, "timestamp"> = await request.json();
  const state: QueueState = { ...body, timestamp: Date.now() };
  await redis.set("queue_state", state);
  return NextResponse.json({ ok: true });
}

// Bridge reads on startup to resume playback (only if saved < 30 min ago)
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (!claveValida(request.headers.get("x-api-key") ?? searchParams.get("key"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const state = await redis.get<QueueState>("queue_state");
  if (!state || Date.now() - state.timestamp > 30 * 60 * 1000) {
    return NextResponse.json(null);
  }
  return NextResponse.json(state);
}
