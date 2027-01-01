import { redis } from "@/lib/redis";
import { NextResponse } from "next/server";
import { claveValida } from "@/lib/auth";

// Sin esto Next guarda la respuesta al compilar y el estado nunca cambia.
export const dynamic = "force-dynamic";

// Bridge calls POST every 10 s to signal it's alive
export async function POST(request: Request) {
  const apiKey = request.headers.get("x-api-key");
  if (!claveValida(apiKey)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await redis.set("bridge_status", Date.now());
  return NextResponse.json({ ok: true });
}

// UI polls GET to check if bridge is online (online = last ping < 20 s ago)
export async function GET() {
  const lastSeen = await redis.get<number>("bridge_status");
  const online = lastSeen != null && Date.now() - lastSeen < 20_000;
  return NextResponse.json({ online, lastSeen: lastSeen ?? null });
}
