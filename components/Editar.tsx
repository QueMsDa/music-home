"use client";

import { useEffect, useState } from "react";
import { leerArchivo, reducir } from "@/lib/caratula";
import type { Song } from "@/lib/types";
import Caratula from "./Caratula";
import Dialogo from "./Dialogo";

interface Props {
  song: Song;
  onGuardar: (cambios: Partial<Song>, caratula?: Blob) => Promise<boolean>;
  onCerrar: () => void;
}

export default function Editar({ song, onGuardar, onCerrar }: Props) {
  const [datos, setDatos] = useState({ title: song.title, artist: song.artist, album: song.album });
  const [guardando, setGuardando] = useState(false);
  const [imagen, setImagen] = useState<{ blob: Blob; url: string } | null>(null);
  const [nota, setNota] = useState("");
  const campos = [
    ["title", "Título"],
    ["artist", "Artista"],
    ["album", "Álbum"],
  ] as const;

  useEffect(() => () => void (imagen && URL.revokeObjectURL(imagen.url)), [imagen]);

  const usar = async (traer: () => Promise<Blob | undefined>, sin: string) => {
    setNota("Buscando…");
    const blob = await traer().catch(() => undefined);
    if (blob) setImagen({ blob, url: URL.createObjectURL(blob) });
    setNota(blob ? "" : sin);
  };

  return (
    <Dialogo titulo="Editar datos" onCerrar={onCerrar}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setGuardando(true);
          if (await onGuardar(datos, imagen?.blob)) onCerrar();
          else setGuardando(false);
        }}
      >
        <div className="flex items-center gap-4">
          <Caratula song={{ ...song, cover: imagen?.url ?? song.cover }} c="h-20 w-20 rounded-lg" />
          <div className="text-sm">
            <label className="flex min-h-11 cursor-pointer items-center text-accent underline underline-offset-4 focus-within:outline focus-within:outline-2 focus-within:outline-accent">
              Elegir una imagen
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) usar(() => reducir(f), "No se pudo abrir esa imagen.");
                }}
              />
            </label>
            <button
              type="button"
              className="min-h-11 text-accent underline underline-offset-4"
              onClick={() => usar(async () => (await leerArchivo(await (await fetch(song.url)).blob())).caratula, "El archivo no trae carátula.")}
            >
              Usar la del archivo
            </button>
            <p role="status" className="text-muted">{nota}</p>
          </div>
        </div>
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
