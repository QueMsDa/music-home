"use client";

import { useState } from "react";
import type { Song } from "@/lib/types";
import Dialogo from "./Dialogo";

interface Props {
  song: Song;
  onGuardar: (cambios: Partial<Song>) => Promise<boolean>;
  onCerrar: () => void;
}

export default function Editar({ song, onGuardar, onCerrar }: Props) {
  const [datos, setDatos] = useState({ title: song.title, artist: song.artist, album: song.album });
  const [guardando, setGuardando] = useState(false);
  const campos = [
    ["title", "Título"],
    ["artist", "Artista"],
    ["album", "Álbum"],
  ] as const;

  return (
    <Dialogo titulo="Editar datos" onCerrar={onCerrar}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setGuardando(true);
          if (await onGuardar(datos)) onCerrar();
          else setGuardando(false);
        }}
      >
        {campos.map(([campo, nombre]) => (
          <label key={campo} className="block text-sm text-muted">
            {nombre}
            <input
              required
              maxLength={200}
              value={datos[campo]}
              onChange={(e) => setDatos({ ...datos, [campo]: e.target.value })}
              className="campo mt-1.5"
            />
          </label>
        ))}
        <button type="submit" disabled={guardando} className="boton-principal w-full py-2.5">
          {guardando ? "Guardando…" : "Guardar cambios"}
        </button>
      </form>
    </Dialogo>
  );
}
