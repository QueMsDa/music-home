"use client";

import { useEffect, useRef, useState } from "react";
import type { Song } from "@/lib/types";
import { tiempo } from "@/lib/formato";
import Caratula from "./Caratula";
import Icono from "./Iconos";

interface Props {
  songs: Song[];
  actual: Song | null;
  sonando: boolean;
  demo: boolean;
  descargadas: Set<string>;
  puedeDescargar: boolean;
  enLista: boolean;
  onTocar: (i: number) => void;
  onFavorita: (song: Song) => void;
  onDespues: (song: Song) => void;
  onArtista: (artista: string) => void;
  onLista: (song: Song) => void;
  onSacar: (song: Song) => void;
  onDescarga: (song: Song) => void;
  onEditar: (song: Song) => void;
  onQuitar: (song: Song) => void;
}

export default function Lista(p: Props) {
  const [menu, setMenu] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    menuRef.current?.querySelector("button")?.focus();
    const fuera = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !(e.target as Element).closest("[data-menu]")) setMenu(null);
    };
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", fuera);
    return () => {
      document.removeEventListener("pointerdown", fuera);
      document.removeEventListener("keydown", fuera);
    };
  }, [menu]);

  return (
    <ul>
      {p.songs.map((song, i) => {
        const activa = p.actual?.id === song.id;
        const opcion = (texto: string, f: () => void, clase = "") => (
          <button
            role="menuitem"
            onClick={() => {
              setMenu(null);
              f();
            }}
            className={`block w-full px-4 py-2.5 text-left text-sm hover:bg-line ${clase}`}
          >
            {texto}
          </button>
        );
        return (
          <li key={song.id} className={`relative flex items-center rounded-xl pr-1 ${activa ? "bg-card" : "hover:bg-surface"}`}>
            <button
              onClick={() => p.onTocar(i)}
              aria-label={`${activa && p.sonando ? "Pausar" : "Reproducir"} ${song.title}, de ${song.artist}`}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 text-left"
            >
              <span className="relative">
                <Caratula song={song} c="h-12 w-12 rounded-lg" />
                {activa && (
                  <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/60">
                    <span className={`ecualizador flex h-4 items-end gap-[3px] ${p.sonando ? "activo" : ""}`}>
                      <span />
                      <span />
                      <span />
                    </span>
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1 md:flex md:items-center md:gap-4">
                <span className={`block truncate font-medium md:flex-1 ${activa ? "text-accent" : ""}`}>{song.title}</span>
                <span className="flex min-w-0 items-center gap-1 text-sm text-muted md:flex-1">
                  {p.descargadas.has(song.id) && (
                    <>
                      <Icono n="descargar" c="w-3.5 h-3.5 shrink-0 text-accent" />
                      <span className="sr-only">Descargada.</span>
                    </>
                  )}
                  <span className="truncate">{song.artist}</span>
                </span>
                <span className="hidden truncate text-sm text-muted lg:block lg:flex-1">{song.album}</span>
              </span>
              <span className="hidden w-12 text-right text-sm tabular-nums text-muted sm:block">
                {song.duration ? tiempo(song.duration) : ""}
              </span>
            </button>
            <button
              onClick={() => p.onFavorita(song)}
              aria-pressed={!!song.favorite}
              aria-label={`Favorita: ${song.title}`}
              className={`boton-icono ${song.favorite ? "text-accent" : ""}`}
            >
              <Icono n="corazon" lleno={song.favorite} />
            </button>
            <div data-menu>
              <button
                onClick={() => setMenu(menu === song.id ? null : song.id)}
                aria-haspopup="menu"
                aria-expanded={menu === song.id}
                aria-label={`Más opciones de ${song.title}`}
                className="boton-icono"
              >
                <Icono n="mas" />
              </button>
              {menu === song.id && (
                <div
                  ref={menuRef}
                  role="menu"
                  className={`absolute right-2 z-20 w-52 overflow-hidden rounded-xl bg-card py-1 shadow-xl ring-1 ring-line ${
                    i > 4 && i >= p.songs.length - 5 ? "bottom-12" : "top-12"
                  }`}
                >
                  {opcion("Reproducir después", () => p.onDespues(song))}
                  {opcion("Agregar a una lista", () => p.onLista(song))}
                  {p.enLista && opcion("Sacar de esta lista", () => p.onSacar(song))}
                  {p.puedeDescargar &&
                    opcion(p.descargadas.has(song.id) ? "Borrar descarga" : "Descargar", () => p.onDescarga(song))}
                  {opcion("Ver más del artista", () => p.onArtista(song.artist))}
                  {!p.demo && opcion("Editar datos", () => p.onEditar(song))}
                  {!p.demo && opcion("Quitar de la biblioteca", () => p.onQuitar(song), "text-red-300")}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
