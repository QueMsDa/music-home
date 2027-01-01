"use client";

import type { Song } from "@/lib/types";
import type { Reproductor } from "@/lib/usePlayer";
import { Avance, Controles, Volumen } from "./Barra";
import Caratula from "./Caratula";
import Cola from "./Cola";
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
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
              <Volumen r={r} />
              <Apagado r={r} />
            </div>
          </div>
        </div>

        <div className="px-4 pb-8 md:w-96 md:overflow-y-auto md:border-l md:border-line md:px-5 md:pt-4">
          <h3 className="mb-2 px-2 font-semibold">A continuación</h3>
          <Cola r={r} />
        </div>
      </div>
    </Dialogo>
  );
}

function Apagado({ r }: { r: Reproductor }) {
  const d = r.dormir;
  const elegir = (v: string) => r.setDormir(!v ? null : v === "cancion" ? "cancion" : { fin: Date.now() + Number(v) * 60_000 });
  const hora = d && d !== "cancion" && new Date(d.fin).toLocaleTimeString("es-PE", { hour: "numeric", minute: "2-digit" });
  return (
    <label className={`flex items-center gap-2 text-sm ${d ? "text-accent" : "text-muted"}`}>
      <Icono n="luna" />
      <span className="sr-only">Apagar la música</span>
      <select value={d === "cancion" ? "cancion" : d ? "hora" : ""} onChange={(e) => elegir(e.target.value)} className="min-h-11 rounded-lg bg-surface px-3">
        <option value="">Sin temporizador</option>
        {hora && <option value="hora" disabled>{`Se apaga a las ${hora}`}</option>}
        {[15, 30, 45, 60, 90].map((m) => <option key={m} value={m}>{`Apagar en ${m} min`}</option>)}
        {!r.enCasa && <option value="cancion">Al terminar la canción</option>}
      </select>
    </label>
  );
}
