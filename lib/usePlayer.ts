"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import { barajar } from "./formato";
import type { Song } from "./types";

export type Repetir = "no" | "todas" | "una";
const AJUSTES = "musichome-ajustes";

// La cola es independiente de lo que se ve en la biblioteca: buscar o filtrar no cambia lo que suena.
export function usePlayer(avisar: (texto: string) => void) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [cola, setCola] = useState<Song[]>([]);
  const [indice, setIndice] = useState(0);
  const [sonando, setSonando] = useState(false);
  const [posicion, setPosicion] = useState(0);
  const [duracion, setDuracion] = useState(0);
  const [volumen, setVolumenEstado] = useState(0.8);
  const [aleatorio, setAleatorio] = useState(false);
  const [repetir, setRepetir] = useState<Repetir>("no");
  const [enCasa, setEnCasa] = useState(false); // true: suena en el Google Home

  const actual = cola[indice] ?? null;
  const ref = useRef({ cola, indice, sonando, aleatorio, repetir, enCasa, volumen });
  ref.current = { cola, indice, sonando, aleatorio, repetir, enCasa, volumen };
  const ordenOriginal = useRef<Song[]>([]);
  const ultimoEnvio = useRef(0);
  const casaIniciada = useRef(false); // false: el Google Home aún no recibió la cola
  const esperaVolumen = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    try {
      const a = JSON.parse(localStorage.getItem(AJUSTES) ?? "{}");
      if (typeof a.volumen === "number") setVolumenEstado(Math.min(1, Math.max(0, a.volumen)));
      if (typeof a.aleatorio === "boolean") setAleatorio(a.aleatorio);
      if (["no", "todas", "una"].includes(a.repetir)) setRepetir(a.repetir);
    } catch {}
  }, []);

  const recordar = (cambio: object) => {
    const { volumen, aleatorio, repetir } = ref.current;
    localStorage.setItem(AJUSTES, JSON.stringify({ volumen, aleatorio, repetir, ...cambio }));
  };

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volumen;
  }, [volumen]);

  const arrancar = useCallback(() => {
    audioRef.current?.play().catch((e: Error) => {
      if (e.name !== "AbortError") avisar("No se pudo reproducir esta canción.");
    });
  }, [avisar]);

  const enviar = useCallback(
    async (c: Parameters<typeof api.comando>[0]) => {
      ultimoEnvio.current = Date.now();
      try {
        await api.comando(c);
        return true;
      } catch {
        avisar("No se pudo enviar la orden al Google Home.");
        return false;
      }
    },
    [avisar]
  );

  const poner = useCallback(
    async (lista: Song[], i: number, casa = ref.current.enCasa) => {
      const song = lista[i];
      if (!song) return;
      setCola(lista);
      setIndice(i);
      setPosicion(0);
      setDuracion(song.duration ?? 0);
      const audio = audioRef.current;
      if (casa) {
        audio?.pause();
        // Se manda la cola completa para que el Google Home siga solo con la siguiente.
        const ok = await enviar({
          action: "play_queue",
          songUrl: song.url,
          songTitle: song.title,
          songArtist: song.artist,
          queue: lista,
          queueIndex: i,
        });
        casaIniciada.current = ok;
        setSonando(ok);
      } else if (audio) {
        audio.src = song.url;
        arrancar();
      }
    },
    [arrancar, enviar]
  );

  const tocar = (lista: Song[], i: number, mezclar = ref.current.aleatorio) => {
    ordenOriginal.current = lista;
    if (!mezclar) return poner(lista, i);
    return poner([lista[i], ...barajar(lista.filter((_, j) => j !== i))], 0);
  };

  const mezclarTodo = (lista: Song[]) => {
    if (!lista.length) return;
    setAleatorio(true);
    recordar({ aleatorio: true });
    tocar(lista, Math.floor(Math.random() * lista.length), true);
  };

  const irA = (i: number) => poner(ref.current.cola, i);

  const siguiente = useCallback(
    (automatico = false) => {
      const { cola, indice, repetir } = ref.current;
      if (!cola.length) return;
      if (automatico && repetir === "una") {
        if (audioRef.current) audioRef.current.currentTime = 0;
        return arrancar();
      }
      if (automatico && repetir === "no" && indice === cola.length - 1) return;
      poner(cola, (indice + 1) % cola.length);
    },
    [arrancar, poner]
  );

  const anterior = useCallback(() => {
    const { cola, indice, enCasa } = ref.current;
    if (!cola.length) return;
    const audio = audioRef.current;
    // Como en cualquier reproductor: primero vuelve al inicio de la canción.
    if (!enCasa && audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    poner(cola, (indice - 1 + cola.length) % cola.length);
  }, [poner]);

  const alternar = useCallback(async () => {
    const { cola, indice, sonando, enCasa } = ref.current;
    if (!cola.length) return;
    if (enCasa && !casaIniciada.current) poner(cola, indice);
    else if (enCasa) {
      if (await enviar({ action: sonando ? "pause" : "resume" })) setSonando(!sonando);
    } else if (audioRef.current?.paused) arrancar();
    else audioRef.current?.pause();
  }, [arrancar, enviar, poner]);

  const buscarEn = useCallback((s: number) => {
    const audio = audioRef.current;
    if (!audio || ref.current.enCasa || !Number.isFinite(audio.duration)) return;
    audio.currentTime = Math.min(audio.duration, Math.max(0, s));
    setPosicion(audio.currentTime);
  }, []);

  const setVolumen = (v: number) => {
    setVolumenEstado(v);
    recordar({ volumen: v });
    if (!ref.current.enCasa) return;
    clearTimeout(esperaVolumen.current);
    esperaVolumen.current = setTimeout(() => enviar({ action: "volume", volume: v }), 350);
  };

  const cambiarAleatorio = () => {
    const { cola, indice, aleatorio, enCasa } = ref.current;
    setAleatorio(!aleatorio);
    recordar({ aleatorio: !aleatorio });
    const song = cola[indice];
    if (!song || enCasa) return;
    if (!aleatorio) {
      setCola([song, ...barajar(cola.filter((_, j) => j !== indice))]);
      setIndice(0);
    } else {
      const quedan = new Set(cola.map((s) => s.id));
      const lista = ordenOriginal.current.filter((s) => quedan.has(s.id));
      const agregadas = cola.filter((s) => !lista.some((x) => x.id === s.id));
      const nueva = [...lista, ...agregadas];
      setCola(nueva);
      setIndice(nueva.findIndex((s) => s.id === song.id));
    }
  };

  const cambiarRepetir = () => {
    const orden: Repetir[] = ["no", "todas", "una"];
    const nuevo = orden[(orden.indexOf(ref.current.repetir) + 1) % 3];
    setRepetir(nuevo);
    recordar({ repetir: nuevo });
  };

  const despues = (song: Song) => {
    const { cola, indice } = ref.current;
    const actual = cola[indice];
    if (!actual) return void tocar([song], 0, false);
    if (actual.id === song.id) return;
    const resto = cola.filter((s) => s.id !== song.id);
    const i = resto.findIndex((s) => s.id === actual.id);
    setCola([...resto.slice(0, i + 1), song, ...resto.slice(i + 1)]);
    setIndice(i);
  };

  const detener = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    setCola([]);
    setIndice(0);
    setSonando(false);
    setPosicion(0);
    setDuracion(0);
  }, []);

  const quitar = (id: string) => {
    const { cola, indice, sonando } = ref.current;
    const i = cola.findIndex((s) => s.id === id);
    if (i < 0) return;
    const resto = cola.filter((s) => s.id !== id);
    if (!resto.length) return detener();
    if (i !== indice) {
      setCola(resto);
      setIndice(i < indice ? indice - 1 : indice);
    } else if (sonando) poner(resto, i % resto.length);
    else detener();
  };

  const actualizar = (song: Song) => {
    setCola((c) => c.map((s) => (s.id === song.id ? song : s)));
    ordenOriginal.current = ordenOriginal.current.map((s) => (s.id === song.id ? song : s));
  };

  const cambiarSalida = async (casa: boolean) => {
    const { cola, indice, sonando, enCasa } = ref.current;
    if (casa === enCasa) return;
    setEnCasa(casa);
    casaIniciada.current = false;
    if (!casa) await enviar({ action: "stop" });
    if (!cola.length) return;
    if (sonando) poner(cola, indice, casa);
    else if (!casa && audioRef.current) audioRef.current.src = cola[indice].url;
  };

  // El Google Home avanza solo: aquí se consulta por qué canción va.
  useEffect(() => {
    if (!enCasa) return;
    const id = setInterval(async () => {
      if (document.hidden || Date.now() - ultimoEnvio.current < 8000) return;
      const e = await api.estadoCola().catch(() => null);
      if (!e?.queue?.length || e.timestamp < ultimoEnvio.current || !ref.current.enCasa) return;
      const va = e.queue[e.queueIndex];
      const { cola, indice } = ref.current;
      if (va && va.id !== cola[indice]?.id) {
        setCola(e.queue);
        setIndice(e.queueIndex);
      }
    }, 6000);
    return () => clearInterval(id);
  }, [enCasa]);

  // Controles en la pantalla de bloqueo, auriculares y teclado multimedia.
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    ms.metadata =
      actual && !enCasa
        ? new MediaMetadata({ title: actual.title, artist: actual.artist, album: actual.album })
        : null;
    const acciones: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", () => alternar()],
      ["pause", () => alternar()],
      ["nexttrack", () => siguiente()],
      ["previoustrack", () => anterior()],
      ["seekto", (d) => d.seekTime != null && buscarEn(d.seekTime)],
    ];
    for (const [a, f] of acciones) {
      try {
        ms.setActionHandler(a, f);
      } catch {}
    }
  }, [actual, enCasa, alternar, siguiente, anterior, buscarEn]);

  const audioProps = {
    ref: audioRef,
    onPlay: () => setSonando(true),
    onPause: () => !ref.current.enCasa && setSonando(false),
    onTimeUpdate: () => !ref.current.enCasa && setPosicion(audioRef.current?.currentTime ?? 0),
    onLoadedMetadata: () => setDuracion(audioRef.current?.duration ?? 0),
    onEnded: () => siguiente(true),
  };

  return {
    audioProps, cola, indice, actual, sonando, posicion, duracion, volumen, aleatorio, repetir, enCasa,
    tocar, mezclarTodo, irA, siguiente, anterior, alternar, buscarEn, setVolumen, cambiarAleatorio,
    cambiarRepetir, despues, quitar, actualizar, cambiarSalida, detener,
  };
}

export type Reproductor = ReturnType<typeof usePlayer>;
