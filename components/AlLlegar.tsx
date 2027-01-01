"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Lista, Llegada } from "@/lib/types";
import Dialogo from "./Dialogo";

const hora = (h: number) => `${h % 12 || 12}:00 ${h < 12 ? "a. m." : "p. m."}`;

export default function AlLlegar({ listas, conectado, avisar, onCerrar }: { listas: Lista[]; conectado: boolean; avisar: (t: string) => void; onCerrar: () => void }) {
  const [a, setA] = useState<Llegada | null>(null);
  const [fallo, setFallo] = useState(false);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    api.llegada().then(setA).catch(() => setFallo(true));
  }, []);

  const horas = (campo: "from" | "to", nombre: string) => (
    <label className="block flex-1 text-sm text-muted">
      {nombre}
      <select value={a![campo]} onChange={(e) => setA({ ...a!, [campo]: Number(e.target.value) })} className="campo mt-1.5">
        {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hora(h)}</option>)}
      </select>
    </label>
  );

  return (
    <Dialogo titulo="Música al llegar a casa" onCerrar={onCerrar}>
      {fallo ? (
        <p className="text-muted">No se pudieron leer los ajustes. Intenta más tarde.</p>
      ) : !a ? (
        <p className="text-muted">Cargando…</p>
      ) : (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setGuardando(true);
            try {
              await api.guardarLlegada(a);
              avisar(a.active ? "Listo. Sonará cuando llegues." : "La música al llegar está apagada.");
              onCerrar();
            } catch {
              avisar("No se pudieron guardar los ajustes.");
              setGuardando(false);
            }
          }}
        >
          <p className="text-sm text-muted">
            Cuando tu teléfono vuelve al Wi-Fi después de un rato fuera, el parlante empieza solo.{" "}
            {conectado ? "El programa de casa está encendido." : "Ahora el programa de casa está apagado: enciende la computadora."}
          </p>
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input type="checkbox" checked={a.active} onChange={(e) => setA({ ...a, active: e.target.checked })} className="h-5 w-5 accent-accent" />
            Poner música cuando llego
          </label>
          <fieldset disabled={!a.active} className="space-y-4 disabled:opacity-50">
            <label className="block text-sm text-muted">
              Qué suena, mezclado
              <select value={a.source} onChange={(e) => setA({ ...a, source: e.target.value })} className="campo mt-1.5">
                <option value="todas">Toda la biblioteca</option>
                <option value="favoritas">Favoritas</option>
                {listas.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                {!["todas", "favoritas"].includes(a.source) && !listas.some((l) => l.id === a.source) && <option value={a.source}>Lista borrada</option>}
              </select>
            </label>
            <div className="flex gap-3">
              {horas("from", "Desde")}
              {horas("to", "Hasta")}
            </div>
            <label className="block text-sm text-muted">
              Volumen: {Math.round(a.volume * 100)} %
              <input
                type="range" min={0.05} max={1} step={0.05} value={a.volume}
                onChange={(e) => setA({ ...a, volume: Number(e.target.value) })}
                style={{ "--p": `${((a.volume - 0.05) / 0.95) * 100}%` } as React.CSSProperties}
                className="barra mt-1 w-full"
              />
            </label>
          </fieldset>
          <button disabled={guardando} className="boton-principal w-full py-2.5">{guardando ? "Guardando…" : "Guardar"}</button>
        </form>
      )}
    </Dialogo>
  );
}
