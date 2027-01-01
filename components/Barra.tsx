"use client";

import type { Reproductor } from "@/lib/usePlayer";
import { tiempo } from "@/lib/formato";
import Caratula from "./Caratula";
import Icono from "./Iconos";

const pct = (v: number, max: number) => ({ "--p": `${max ? Math.min(100, (v / max) * 100) : 0}%` }) as React.CSSProperties;

export function Avance({ r }: { r: Reproductor }) {
  if (r.enCasa) return <p className="text-center text-sm text-accent">Sonando en el Google Home</p>;
  return (
    <div className="flex w-full items-center gap-3 text-xs tabular-nums text-muted">
      <span className="w-9 text-right">{tiempo(r.posicion)}</span>
      <input
        type="range"
        aria-label="Avance de la canción"
        aria-valuetext={`${tiempo(r.posicion)} de ${tiempo(r.duracion)}`}
        min={0}
        max={r.duracion || 1}
        step={0.1}
        value={Math.min(r.posicion, r.duracion || 1)}
        onChange={(e) => r.buscarEn(Number(e.target.value))}
        style={pct(r.posicion, r.duracion)}
        className="barra min-w-0 flex-1"
      />
      <span className="w-9">{tiempo(r.duracion)}</span>
    </div>
  );
}

export function Controles({ r, grande }: { r: Reproductor; grande?: boolean }) {
  const ic = grande ? "w-8 h-8" : "w-6 h-6";
  return (
    <div className={`flex items-center justify-center ${grande ? "gap-3" : "gap-1"}`}>
      <button
        onClick={r.cambiarAleatorio}
        disabled={r.enCasa}
        aria-pressed={r.aleatorio}
        aria-label="Orden aleatorio"
        title="Orden aleatorio"
        className={`boton-icono ${r.aleatorio ? "text-accent" : ""}`}
      >
        <Icono n="mezclar" />
      </button>
      <button onClick={r.anterior} aria-label="Anterior" title="Anterior" className="boton-icono text-white">
        <Icono n="anterior" c={ic} />
      </button>
      <button
        onClick={r.alternar}
        aria-label={r.sonando ? "Pausar" : "Reproducir"}
        title={r.sonando ? "Pausar" : "Reproducir"}
        className={`flex items-center justify-center rounded-full bg-accent text-bg transition-transform active:scale-95 ${
          grande ? "h-16 w-16" : "h-11 w-11"
        }`}
      >
        <Icono n={r.sonando ? "pausa" : "play"} c={ic} />
      </button>
      <button onClick={() => r.siguiente()} aria-label="Siguiente" title="Siguiente" className="boton-icono text-white">
        <Icono n="siguiente" c={ic} />
      </button>
      <button
        onClick={r.cambiarRepetir}
        disabled={r.enCasa}
        aria-label={{ no: "Repetir: no", todas: "Repetir: toda la cola", una: "Repetir: esta canción" }[r.repetir]}
        title={{ no: "Repetir: no", todas: "Repetir: toda la cola", una: "Repetir: esta canción" }[r.repetir]}
        className={`boton-icono relative ${r.repetir !== "no" ? "text-accent" : ""}`}
      >
        <Icono n="repetir" />
        {r.repetir === "una" && (
          <span className="absolute right-1 top-1 rounded-full bg-accent px-1 text-[10px] font-bold leading-[14px] text-bg">1</span>
        )}
      </button>
    </div>
  );
}

export function Volumen({ r }: { r: Reproductor }) {
  return (
    <div className="flex items-center gap-2">
      <Icono n={r.volumen ? "volumen" : "mudo"} c="w-5 h-5 text-muted" />
      <input
        type="range"
        aria-label="Volumen"
        min={0}
        max={1}
        step={0.01}
        value={r.volumen}
        onChange={(e) => r.setVolumen(Number(e.target.value))}
        style={pct(r.volumen, 1)}
        className="barra w-24"
      />
    </div>
  );
}

export default function Barra({ r, onAbrir }: { r: Reproductor; onAbrir: () => void }) {
  const song = r.actual;
  if (!song) return null;
  return (
    <section
      aria-label="Reproductor"
      className="relative shrink-0 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      {!r.enCasa && (
        <div className="absolute inset-x-0 -top-px h-0.5 bg-line md:hidden">
          <div className="h-full bg-accent" style={{ width: pct(r.posicion, r.duracion)["--p" as keyof React.CSSProperties] as string }} />
        </div>
      )}
      <div className="flex items-center gap-2 px-3 py-2 md:grid md:grid-cols-[1fr_minmax(0,34rem)_1fr] md:gap-6 md:px-6 md:py-3">
        <button onClick={onAbrir} aria-label="Ver lo que está sonando" className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left">
          <Caratula song={song} c="h-12 w-12 rounded-lg" />
          <span className="min-w-0">
            <span className="block truncate font-medium">{song.title}</span>
            <span className="block truncate text-sm text-muted">{r.enCasa ? "En el Google Home" : song.artist}</span>
          </span>
        </button>

        <div className="hidden md:block">
          <Controles r={r} />
          <Avance r={r} />
        </div>

        <div className="hidden items-center justify-end gap-3 md:flex">
          <Volumen r={r} />
          <button onClick={onAbrir} aria-label="Ver la cola" title="Ver la cola" className="boton-icono">
            <Icono n="cola" />
          </button>
        </div>

        <div className="flex items-center md:hidden">
          <button onClick={r.alternar} aria-label={r.sonando ? "Pausar" : "Reproducir"} className="boton-icono text-accent">
            <Icono n={r.sonando ? "pausa" : "play"} c="w-8 h-8" />
          </button>
          <button onClick={() => r.siguiente()} aria-label="Siguiente" className="boton-icono text-white">
            <Icono n="siguiente" c="w-6 h-6" />
          </button>
        </div>
      </div>
    </section>
  );
}
