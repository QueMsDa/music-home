import { redis } from "./redis";
import type { Command, Song } from "./types";

// La hora va aparte: el programa de casa la consulta seguido y así no se lee toda la cola cada vez.
export async function ponerOrden(c: Omit<Command, "timestamp">): Promise<number> {
  const timestamp = Date.now();
  await redis.mset({ command: { ...c, timestamp }, command_ts: timestamp });
  return timestamp;
}

export const ordenDeCola = (queue: Song[], queueIndex = 0, volume?: number): Omit<Command, "timestamp"> => ({
  action: "play_queue",
  songUrl: queue[queueIndex].url,
  songTitle: queue[queueIndex].title,
  songArtist: queue[queueIndex].artist,
  queue,
  queueIndex,
  ...(volume === undefined ? {} : { volume }),
});
