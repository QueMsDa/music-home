"use client";

import { useState } from "react";
import type { Lista, Song } from "@/lib/types";
import Dialogo from "./Dialogo";
import Icono from "./Iconos";

export function NombreLista({ inicial = "", onGuardar, onCerrar }: { inicial?: string; onGuardar: (n: string) => void; onCerrar: () => void }) {
  const [nombre, setNombre] = useState(inicial);
  return (
    <Dialogo titulo={inicial ? "Cambiar nombre" : "Nueva lista"} onCerrar={onCerrar}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!nombre.trim()) return;
          onGuardar(nombre.trim());
          onCerrar();
        }}
      >
        <label className="block text-sm text-muted">
          Nombre
          <input autoFocus required maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} className="campo mt-1.5" />
        </label>
        <button className="boton-principal w-full py-2.5">{inicial ? "Guardar" : "Crear lista"}</button>
      </form>
    </Dialogo>
  );
}

interface Props {
  song: Song;
  listas: Lista[];
  onCambiar: (lista: Lista) => void;
  onCrear: (nombre: string, songs: string[]) => void;
  onCerrar: () => void;
}

export function AgregarALista({ song, listas, onCambiar, onCrear, onCerrar }: Props) {
  const [nombre, setNombre] = useState("");
  return (
    <Dialogo titulo="Agregar a una lista" onCerrar={onCerrar}>
      <p className="-mt-2 mb-3 truncate text-sm text-muted">{song.title}</p>
      {listas.length > 0 && (
        <ul className="-mx-2 mb-4 max-h-64 overflow-y-auto">
          {listas.map((l) => {
            const esta = l.songs.includes(song.id);
            return (
              <li key={l.id}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-card">
                  <input
                    type="checkbox"
                    checked={esta}
                    onChange={() => onCambiar({ ...l, songs: esta ? l.songs.filter((x) => x !== song.id) : [...l.songs, song.id] })}
                    className="h-5 w-5 accent-accent"
                  />
                  <span className="min-w-0 flex-1 truncate">{l.name}</span>
                  <span className="text-sm tabular-nums text-muted">{l.songs.length}</span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!nombre.trim()) return;
          onCrear(nombre.trim(), [song.id]);
          setNombre("");
        }}
      >
        <input aria-label="Nombre de la lista nueva" placeholder="Lista nueva" maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} className="campo min-w-0" />
        <button aria-label="Crear lista" className="boton-principal shrink-0 px-3.5">
          <Icono n="agregar" />
        </button>
      </form>
    </Dialogo>
  );
}
