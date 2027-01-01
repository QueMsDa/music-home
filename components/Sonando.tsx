"use client";

import type { Song } from "@/lib/types";
import type { Reproductor } from "@/lib/usePlayer";
import { tiempo } from "@/lib/formato";
import { Avance, Controles, Volumen } from "./Barra";
import Caratula from "./Caratula";
import Dialogo from "./Dialogo";
import Icono from "./Iconos";

interface Props {
  r: Reproductor;
  favorita: boolean;
  onFavorita: (song: Song) => void;
  onCerrar: () => void;
}

export default function Sonando({ r, favorita, onFavorita, onCerrar }: Props) {
  const song = r.actual;
  if (!song) return null;
  const siguen = r.cola.slice(r.indice + 1);
  return (
    <Dialogo titulo="Sonando" onCerrar={onCerrar} completo>
      <div className="min-h-0 flex-1 overflow-y-auto md:flex md:overflow-hidden">
        <div className="mx-auto flex w-full max-w-md flex-col justify-center gap-5 px-6 pb-6 pt-4 md:max-w-none md:flex-1 md:px-12">
          <div className="mx-auto w-full max-w-sm space-y-5">
            <Caratula song={song} c="mx-auto block aspect-square w-full max-w-[min(20rem,42dvh)] rounded-2xl" />
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-2xl font-bold">{song.title}</p>
                <p className="truncate text-muted">{song.artist}</p>
              </div>
              <button
                onClick={() => onFavorita(song)}
                aria-pressed={favorita}
                aria-label="Favorita"
                className={`boton-icono ${favorita ? "text-accent" : ""}`}
              >
                <Icono n="corazon" c="w-7 h-7" lleno={favorita} />
              </button>
            </div>
            <Avance r={r} />
            <Controles r={r} grande />
            <div className="flex justify-center">
              <Volumen r={r} />
            </div>
          </div>
        </div>

        <div className="px-4 pb-8 md:w-96 md:overflow-y-auto md:border-l md:border-line md:px-5 md:pt-4">
          <h3 className="mb-2 px-2 font-semibold">A continuación</h3>
          {siguen.length === 0 ? (
            <p className="px-2 text-sm text-muted">
              {r.repetir === "no" && !r.enCasa ? "No hay más canciones en la cola." : "La cola vuelve a empezar."}
            </p>
          ) : (
            <ol>
              {siguen.slice(0, 100).map((s, i) => (
                <li key={s.id} className="flex items-center rounded-xl hover:bg-surface">
                  <button
                    onClick={() => r.irA(r.indice + 1 + i)}
                    aria-label={`Reproducir ${s.title}`}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 text-left"
                  >
                    <Caratula song={s} c="h-10 w-10 rounded-md" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{s.title}</span>
                      <span className="block truncate text-xs text-muted">{s.artist}</span>
                    </span>
                    <span className="text-xs tabular-nums text-muted">{s.duration ? tiempo(s.duration) : ""}</span>
                  </button>
                  {!r.enCasa && (
                    <button onClick={() => r.quitar(s.id)} aria-label={`Sacar ${s.title} de la cola`} className="boton-icono">
                      <Icono n="cerrar" c="w-4 h-4" />
                    </button>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </Dialogo>
  );
}
