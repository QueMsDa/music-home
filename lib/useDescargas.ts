"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Song } from "./types";

const AUDIO = "musichome-audio";
const APP = "musichome-app";
const ruta = (id: string) => `/offline/${encodeURIComponent(id)}`;
const disponible = () => "caches" in window && "serviceWorker" in navigator;

// Guarda la versión actual de la página para abrirla sin internet y suelta la anterior.
async function guardarPagina() {
  const cache = await caches.open(APP);
  const usados = performance
    .getEntriesByType("resource")
    .map((r) => r.name)
    .filter((u) => u.startsWith(`${location.origin}/_next/static/`));
  const quiero = new Set([...usados, `${location.origin}/icono.svg`]);
  const pagina = await fetch("/", { cache: "no-store" });
  if (!pagina.ok) return;
  const hay = new Set((await cache.keys()).map((r) => r.url));
  await cache.addAll([...quiero].filter((u) => !hay.has(u)));
  await cache.put("/", pagina);
  for (const u of hay) if (!quiero.has(u) && u !== `${location.origin}/`) await cache.delete(u);
}

export function useDescargas(avisar: (texto: string) => void) {
  const [ids, setIds] = useState<Set<string>>(new Set());
  const [avance, setAvance] = useState<{ hechas: number; total: number } | null>(null);
  const [sePuede, setSePuede] = useState(false);
  const ref = useRef(ids);
  ref.current = ids;
  const cancelar = useRef(false);

  useEffect(() => {
    if (!disponible() || process.env.NODE_ENV !== "production") return;
    setSePuede(true);
    navigator.serviceWorker.register("/sw.js").catch(() => setSePuede(false));
    caches
      .open(AUDIO)
      .then((c) => c.keys())
      .then((ks) =>
        setIds(
          new Set(
            ks
              .map((k) => new URL(k.url).pathname)
              .filter((p) => p.startsWith("/offline/"))
              .map((p) => decodeURIComponent(p.slice(9)))
          )
        )
      )
      .catch(() => {});
    // Con un margen, para no competir con la carga inicial.
    const t = setTimeout(() => guardarPagina().catch(() => {}), 2500);
    return () => clearTimeout(t);
  }, []);

  const fuente = useCallback(
    (song: Song) => (ref.current.has(song.id) && navigator.serviceWorker?.controller ? ruta(song.id) : song.url),
    []
  );

  const descargar = async (songs: Song[]) => {
    const faltan = songs.filter((s) => !ref.current.has(s.id));
    if (!faltan.length || avance) return;
    cancelar.current = false;
    navigator.storage?.persist?.().catch(() => {});
    const cache = await caches.open(AUDIO);
    let hechas = 0;
    let fallo = "";
    for (const song of faltan) {
      if (cancelar.current) break;
      setAvance({ hechas, total: faltan.length });
      try {
        const res = await fetch(song.url);
        if (!res.ok) throw new Error(String(res.status));
        await cache.put(ruta(song.id), res);
        if (cancelar.current) {
          await cache.delete(ruta(song.id));
          break;
        }
        if (song.cover) await cache.add(song.cover).catch(() => {});
        setIds((v) => new Set(v).add(song.id));
        hechas++;
      } catch (e) {
        fallo = (e as Error).name === "QuotaExceededError" ? "No queda espacio en este dispositivo." : "Algunas canciones no se descargaron.";
        if ((e as Error).name === "QuotaExceededError" || !navigator.onLine) break;
      }
    }
    setAvance(null);
    if (fallo) avisar(fallo);
    else if (hechas) avisar(hechas === 1 ? "Descargada. Ya suena sin internet." : `${hechas} canciones descargadas.`);
  };

  const borrar = async (song: Song) => {
    setIds((v) => {
      const n = new Set(v);
      n.delete(song.id);
      return n;
    });
    if (!disponible()) return;
    const cache = await caches.open(AUDIO);
    await cache.delete(ruta(song.id));
  };

  const borrarTodas = async () => {
    cancelar.current = true;
    setIds(new Set());
    if (disponible()) await caches.delete(AUDIO);
  };

  return { ids, avance, sePuede, fuente, descargar, borrar, borrarTodas, parar: () => void (cancelar.current = true) };
}
export type Descargas = ReturnType<typeof useDescargas>;
