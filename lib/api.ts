import { leerClave } from "./clave";
import type { Command, Lista, Llegada, Song } from "./types";

const cabeceras = () => ({ "Content-Type": "application/json", "x-api-key": leerClave() });

const pedir = (ruta: string, method = "GET", body?: object) =>
  fetch(ruta, { method, headers: cabeceras(), cache: "no-store", body: body && JSON.stringify(body) });

async function exigir(res: Promise<Response>) {
  const r = await res;
  if (!r.ok) throw new Error(`El servidor respondió ${r.status}`);
  return r;
}

export const api = {
  canciones: () => pedir("/api/songs"),
  editar: async (id: string, cambios: Partial<Song>): Promise<Song> =>
    (await exigir(pedir("/api/songs", "PATCH", { id, ...cambios }))).json(),
  quitar: (id: string) => exigir(pedir("/api/songs", "DELETE", { id })),
  reponer: (song: Song) => exigir(pedir("/api/songs", "POST", song)),
  listas: async (): Promise<Lista[]> => (await exigir(pedir("/api/lists"))).json(),
  guardarLista: (l: Lista) => exigir(pedir("/api/lists", "PUT", l)),
  borrarLista: (id: string) => exigir(pedir("/api/lists", "DELETE", { id })),
  llegada: async (): Promise<Llegada> => (await exigir(pedir("/api/home"))).json(),
  guardarLlegada: (a: Llegada) => exigir(pedir("/api/home", "PUT", a)),
  caratula: async (id: string, imagen: Blob): Promise<Song> =>
    (
      await exigir(
        fetch(`/api/cover?id=${encodeURIComponent(id)}`, {
          method: "POST",
          headers: { "Content-Type": "image/jpeg", "x-api-key": leerClave() },
          body: imagen,
        })
      )
    ).json(),
  comando: (c: Omit<Command, "timestamp">) => exigir(pedir("/api/command", "POST", c)),
  estadoCola: async (): Promise<{ queue: Song[]; queueIndex: number; timestamp: number } | null> =>
    (await exigir(pedir("/api/state"))).json(),
};
