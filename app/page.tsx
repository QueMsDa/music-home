"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Barra from "@/components/Barra";
import Editar from "@/components/Editar";
import Entrada from "@/components/Entrada";
import Icono from "@/components/Iconos";
import Lista from "@/components/Lista";
import Sonando from "@/components/Sonando";
import Subir from "@/components/Subir";
import { api } from "@/lib/api";
import { borrarClave, guardarClave, leerClave } from "@/lib/clave";
import { cancionesDemo } from "@/lib/demo";
import { simple } from "@/lib/formato";
import type { Song } from "@/lib/types";
import { usePlayer } from "@/lib/usePlayer";

type Modo = "cargando" | "entrada" | "biblioteca" | "demo";
type Orden = "recientes" | "titulo" | "artista";
interface Aviso {
  texto: string;
  accion?: { nombre: string; hacer: () => void };
}

export default function Home() {
  const [modo, setModo] = useState<Modo>("cargando");
  const [avisoClave, setAvisoClave] = useState("");
  const [songs, setSongs] = useState<Song[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [soloFavoritas, setSoloFavoritas] = useState(false);
  const [orden, setOrden] = useState<Orden>("recientes");
  const [casaLista, setCasaLista] = useState(false);
  const [panel, setPanel] = useState<"subir" | "sonando" | null>(null);
  const [editando, setEditando] = useState<Song | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const buscador = useRef<HTMLInputElement>(null);

  const avisar = useCallback((texto: string) => setAviso({ texto }), []);
  const r = usePlayer(avisar);
  const demo = modo === "demo";

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(t);
  }, [aviso]);

  const cargar = useCallback(async () => {
    const res = await api.canciones().catch(() => null);
    if (res?.ok) {
      setSongs(await res.json());
      setAvisoClave("");
      setModo("biblioteca");
      return;
    }
    if (res?.status === 401) borrarClave();
    setAvisoClave(res?.status === 401 ? "Clave incorrecta." : "No se pudo cargar la biblioteca. Intenta más tarde.");
    setModo("entrada");
  }, []);

  const abrirDemo = useCallback(() => {
    setSongs(cancionesDemo);
    setModo("demo");
  }, []);

  useEffect(() => {
    if (new URLSearchParams(location.search).has("demo")) abrirDemo();
    else if (leerClave()) cargar();
    else setModo("entrada");
  }, [cargar, abrirDemo]);

  const salir = () => {
    if (r.enCasa) r.cambiarSalida(false);
    r.detener();
    if (!demo) borrarClave();
    if (location.search) history.replaceState(null, "", "/");
    setSongs([]);
    setBusqueda("");
    setSoloFavoritas(false);
    setModo("entrada");
  };

  // ¿Está encendido el programa que conecta con el Google Home?
  useEffect(() => {
    if (modo !== "biblioteca") return;
    const ver = async () => {
      if (document.hidden) return;
      const d = await fetch("/api/status", { cache: "no-store" })
        .then((x) => x.json())
        .catch(() => null);
      setCasaLista(!!d?.online);
    };
    ver();
    const id = setInterval(ver, 15_000);
    return () => clearInterval(id);
  }, [modo]);

  const visibles = useMemo(() => {
    const palabras = simple(busqueda).split(/\s+/).filter(Boolean);
    const lista = songs.filter((s) => {
      if (soloFavoritas && !s.favorite) return false;
      const texto = simple(`${s.title} ${s.artist} ${s.album}`);
      return palabras.every((p) => texto.includes(p));
    });
    const comparar = (a: string, b: string) => a.localeCompare(b, "es", { numeric: true, sensitivity: "base" });
    return lista.sort((a, b) =>
      orden === "titulo"
        ? comparar(a.title, b.title)
        : orden === "artista"
          ? comparar(a.artist, b.artist) || comparar(a.title, b.title)
          : b.uploadedAt.localeCompare(a.uploadedAt)
    );
  }, [songs, busqueda, soloFavoritas, orden]);

  const reemplazar = (song: Song) => {
    setSongs((l) => l.map((s) => (s.id === song.id ? song : s)));
    r.actualizar(song);
  };

  const favorita = async (song: Song) => {
    const antes = songs.find((s) => s.id === song.id) ?? song;
    const nueva = { ...antes, favorite: !antes.favorite };
    reemplazar(nueva);
    if (demo) return;
    try {
      await api.editar(song.id, { favorite: nueva.favorite });
    } catch {
      reemplazar(antes);
      avisar("No se pudo guardar el cambio.");
    }
  };

  const quitar = async (song: Song) => {
    try {
      await api.quitar(song.id);
    } catch {
      return avisar("No se pudo quitar la canción.");
    }
    setSongs((l) => l.filter((s) => s.id !== song.id));
    r.quitar(song.id);
    setAviso({
      texto: `Quitaste «${song.title}».`,
      accion: {
        nombre: "Deshacer",
        hacer: async () => {
          try {
            await api.reponer(song);
            setSongs((l) => [...l, song]);
            setAviso(null);
          } catch {
            avisar("No se pudo recuperar la canción.");
          }
        },
      },
    });
  };

  const tocar = (i: number) => {
    if (visibles[i].id === r.actual?.id) r.alternar();
    else r.tocar(visibles, i);
  };

  // Atajos de teclado
  const atajo = useRef<(e: KeyboardEvent) => void>(() => {});
  atajo.current = (e) => {
    const en = e.target as HTMLElement;
    if (e.ctrlKey || e.metaKey || e.altKey || en.closest("input, select, textarea, [role=menu]")) return;
    if (e.key === "/" && !panel && !editando) {
      e.preventDefault();
      buscador.current?.focus();
    } else if (!r.actual || editando || panel === "subir") return;
    else if (e.key === " " && !en.closest("button, a")) {
      e.preventDefault();
      r.alternar();
    } else if (e.key === "ArrowRight") r.buscarEn(r.posicion + 10);
    else if (e.key === "ArrowLeft") r.buscarEn(r.posicion - 10);
    else if (e.key.toLowerCase() === "n") r.siguiente();
    else if (e.key.toLowerCase() === "p") r.anterior();
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => atajo.current(e);
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, []);

  if (modo === "cargando") return <main className="min-h-[100dvh]" aria-busy="true" />;
  if (modo === "entrada")
    return (
      <Entrada
        aviso={avisoClave}
        onDemo={abrirDemo}
        onClave={async (c) => {
          guardarClave(c);
          await cargar();
        }}
      />
    );

  return (
    <div className="flex h-[100dvh] flex-col">
      <audio {...r.audioProps} preload="metadata" />

      <header className="shrink-0 border-b border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icono.svg" alt="" className="h-8 w-8" />
            <h1 className="text-lg font-bold tracking-tight">MusicHome</h1>
          </div>
          <label className="relative order-last w-full sm:order-none sm:w-auto sm:flex-1">
            <span className="sr-only">Buscar en la biblioteca</span>
            <Icono n="buscar" c="pointer-events-none absolute left-3 top-1/2 w-5 h-5 -translate-y-1/2 text-muted" />
            <input
              ref={buscador}
              type="search"
              placeholder="Buscar por título, artista o álbum"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="campo pl-10"
            />
          </label>
          <div className="ml-auto flex items-center gap-1">
            {!demo && (
              <button onClick={() => setPanel("subir")} className="boton-principal flex items-center gap-2 px-4 py-2 text-sm">
                <Icono n="subir" c="w-4 h-4" /> Subir
              </button>
            )}
            <button onClick={salir} aria-label="Salir" title="Salir" className="boton-icono">
              <Icono n="salir" />
            </button>
          </div>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl px-2 pb-6 pt-4 sm:px-4">
          {demo && (
            <p className="mx-2 mb-4 rounded-xl bg-card px-4 py-3 text-sm leading-relaxed">
              Estás en la demostración: las melodías son de prueba y los cambios no se guardan. En la versión privada se suben
              canciones y se envían al Google Home.
            </p>
          )}

          <div className="mb-3 flex flex-wrap items-center gap-2 px-2">
            <div className="flex rounded-lg bg-surface p-1 text-sm">
              {[false, true].map((fav) => (
                <button
                  key={String(fav)}
                  onClick={() => setSoloFavoritas(fav)}
                  aria-pressed={soloFavoritas === fav}
                  className={`rounded-md px-3 py-1.5 ${soloFavoritas === fav ? "bg-line font-medium" : "text-muted hover:text-white"}`}
                >
                  {fav ? "Favoritas" : "Todas"}
                </button>
              ))}
            </div>
            <select
              aria-label="Ordenar"
              value={orden}
              onChange={(e) => setOrden(e.target.value as Orden)}
              className="rounded-lg bg-surface px-3 py-2.5 text-sm"
            >
              <option value="recientes">Más recientes</option>
              <option value="titulo">Por título</option>
              <option value="artista">Por artista</option>
            </select>
            <button
              onClick={() => r.mezclarTodo(visibles)}
              disabled={!visibles.length}
              className="flex items-center gap-2 rounded-lg bg-surface px-3 py-2 text-sm hover:bg-card disabled:opacity-50"
            >
              <Icono n="mezclar" c="w-5 h-5" /> Mezclar
            </button>

            {!demo && (
              <div className="flex rounded-lg bg-surface p-1 text-sm sm:ml-auto" role="group" aria-label="Dónde suena">
                <button
                  onClick={() => r.cambiarSalida(false)}
                  aria-pressed={!r.enCasa}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 ${!r.enCasa ? "bg-line font-medium" : "text-muted hover:text-white"}`}
                >
                  <Icono n="equipo" c="w-4 h-4" /> Aquí
                </button>
                <button
                  onClick={() =>
                    casaLista
                      ? r.cambiarSalida(true)
                      : avisar("El Google Home no está conectado. Enciende el programa «bridge» en la computadora de casa.")
                  }
                  aria-pressed={r.enCasa}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 ${r.enCasa ? "bg-line font-medium" : "text-muted hover:text-white"}`}
                >
                  <Icono n="casa" c="w-4 h-4" /> Google Home
                  <span className={`h-2 w-2 rounded-full ${casaLista ? "bg-emerald-400" : "bg-line ring-1 ring-muted"}`} />
                  <span className="sr-only">{casaLista ? "conectado" : "sin conexión"}</span>
                </button>
              </div>
            )}
          </div>

          {visibles.length > 0 ? (
            <>
              <Lista
                songs={visibles}
                actual={r.actual}
                sonando={r.sonando}
                demo={demo}
                onTocar={tocar}
                onFavorita={favorita}
                onDespues={(s) => {
                  const habia = !!r.actual;
                  r.despues(s);
                  if (habia) avisar(`«${s.title}» sonará después.`);
                }}
                onArtista={setBusqueda}
                onEditar={setEditando}
                onQuitar={quitar}
              />
              <p className="px-2 pt-4 text-sm text-muted">
                {visibles.length} {visibles.length === 1 ? "canción" : "canciones"}
              </p>
            </>
          ) : (
            <div className="px-4 py-20 text-center">
              <p className="font-medium">
                {busqueda ? "No hay canciones con esa búsqueda." : soloFavoritas ? "Aún no tienes favoritas." : "Tu biblioteca está vacía."}
              </p>
              <p className="mt-1 text-sm text-muted">
                {busqueda ? (
                  <button onClick={() => setBusqueda("")} className="text-accent underline underline-offset-4">
                    Borrar la búsqueda
                  </button>
                ) : soloFavoritas ? (
                  "Toca el corazón de una canción para guardarla aquí."
                ) : (
                  "Sube tus archivos de música para empezar."
                )}
              </p>
            </div>
          )}
        </div>
      </main>

      <div aria-live="polite" className="pointer-events-none relative z-30">
        {aviso && (
          <div className="pointer-events-auto absolute bottom-3 left-1/2 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-4 rounded-xl bg-white px-4 py-3 text-sm text-bg shadow-xl">
            <span>{aviso.texto}</span>
            {aviso.accion && (
              <button onClick={aviso.accion.hacer} className="shrink-0 font-semibold underline underline-offset-4">
                {aviso.accion.nombre}
              </button>
            )}
          </div>
        )}
      </div>

      <Barra r={r} onAbrir={() => setPanel("sonando")} />

      {panel === "sonando" && r.actual && (
        <Sonando
          r={r}
          favorita={!!songs.find((s) => s.id === r.actual?.id)?.favorite}
          onFavorita={favorita}
          onCerrar={() => setPanel(null)}
        />
      )}
      {panel === "subir" && (
        <Subir
          onCerrar={() => setPanel(null)}
          onSubida={(song) => setSongs((l) => [...l.filter((s) => s.id !== song.id), song])}
        />
      )}
      {editando && (
        <Editar
          song={editando}
          onCerrar={() => setEditando(null)}
          onGuardar={async (cambios) => {
            try {
              reemplazar(await api.editar(editando.id, cambios));
              return true;
            } catch {
              avisar("No se pudieron guardar los cambios.");
              return false;
            }
          }}
        />
      )}
    </div>
  );
}
