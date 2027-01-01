"use client";

import { upload } from "@vercel/blob/client";
import { useRef, useState } from "react";
import { api } from "@/lib/api";
import { leerArchivo } from "@/lib/caratula";
import { leerClave } from "@/lib/clave";
import type { Song } from "@/lib/types";
import Dialogo from "./Dialogo";
import Icono from "./Iconos";

interface Props {
  onCerrar: () => void;
  onSubida: (song: Song) => void;
}

type Estado = "espera" | "subiendo" | "lista" | "error";
interface Fila {
  file: File;
  estado: Estado;
  avance: number;
  nota?: string;
}

const MAXIMO = 200 * 1024 * 1024;
const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

function medir(file: File): Promise<number | undefined> {
  return new Promise((listo) => {
    const url = URL.createObjectURL(file);
    const a = new Audio();
    const fin = (v?: number) => {
      clearTimeout(t);
      URL.revokeObjectURL(url);
      listo(v && Number.isFinite(v) ? v : undefined);
    };
    const t = setTimeout(() => fin(), 5000);
    a.onloadedmetadata = () => fin(a.duration);
    a.onerror = () => fin();
    a.src = url;
  });
}

// La canción aparece en la lista unos segundos después de terminar la subida.
async function esperarCancion(url: string): Promise<Song | undefined> {
  for (let i = 0; i < 10; i++) {
    const res = await api.canciones();
    if (res.ok) {
      const song = ((await res.json()) as Song[]).find((s) => s.url === url);
      if (song) return song;
    }
    await pausa(1200);
  }
}

export default function Subir({ onCerrar, onSubida }: Props) {
  const [filas, setFilas] = useState<Fila[]>([]);
  const [subiendo, setSubiendo] = useState(false);
  const [encima, setEncima] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const cambiar = (file: File, c: Partial<Fila>) =>
    setFilas((fs) => fs.map((f) => (f.file === file ? { ...f, ...c } : f)));

  const agregar = (lista: FileList | null) => {
    if (!lista || subiendo) return;
    const nuevas = Array.from(lista).map((file): Fila => {
      const nota = !/^audio\//.test(file.type)
        ? "No es un archivo de audio"
        : file.size > MAXIMO
          ? "Pesa más de 200 MB"
          : undefined;
      return { file, estado: nota ? "error" : "espera", avance: 0, nota };
    });
    setFilas((fs) => [
      ...fs,
      ...nuevas.filter((n) => !fs.some((f) => f.file.name === n.file.name && f.file.size === n.file.size)),
    ]);
  };

  const pendientes = filas.filter((f) => f.estado === "espera");

  const subir = async () => {
    setSubiendo(true);
    for (const { file } of pendientes) {
      try {
        cambiar(file, { estado: "subiendo" });
        const [duration, { datos, caratula }] = await Promise.all([medir(file), leerArchivo(file)]);
        const blob = await upload(file.name, file, {
          access: "public",
          handleUploadUrl: "/api/upload",
          clientPayload: leerClave(),
          onUploadProgress: ({ percentage }) => cambiar(file, { avance: percentage }),
        });
        let song = await esperarCancion(blob.url);
        if (song) {
          song = await api.editar(song.id, { ...datos, duration, size: file.size }).catch(() => song!);
          if (caratula) song = await api.caratula(song.id, caratula).catch(() => song!);
          onSubida(song);
          cambiar(file, { estado: "lista", avance: 100 });
        } else cambiar(file, { estado: "lista", avance: 100, nota: "Subida. Recarga la página para verla." });
      } catch (err) {
        console.error("Error subiendo", file.name, err);
        cambiar(file, { estado: "error", nota: "No se pudo subir" });
      }
    }
    setSubiendo(false);
  };

  return (
    <Dialogo titulo="Subir canciones" onCerrar={() => !subiendo && onCerrar()}>
      <button
        type="button"
        disabled={subiendo}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setEncima(true);
        }}
        onDragLeave={() => setEncima(false)}
        onDrop={(e) => {
          e.preventDefault();
          setEncima(false);
          agregar(e.dataTransfer.files);
        }}
        className={`flex w-full flex-col items-center rounded-xl border-2 border-dashed px-4 py-8 transition-colors disabled:opacity-50 ${
          encima ? "border-accent bg-card" : "border-line hover:border-muted"
        }`}
      >
        <Icono n="subir" c="mb-3 w-8 h-8 text-accent" />
        <span className="font-medium">Elige archivos o arrástralos aquí</span>
        <span className="mt-1 text-sm text-muted">MP3, FLAC, WAV, OGG o AAC, hasta 200 MB cada uno</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="audio/*"
        multiple
        className="hidden"
        onChange={(e) => {
          agregar(e.target.files);
          e.target.value = "";
        }}
      />

      {filas.length > 0 && (
        <ul className="mt-4 max-h-56 space-y-2 overflow-y-auto" aria-live="polite">
          {filas.map((f) => (
            <li key={f.file.name + f.file.size} className="rounded-lg bg-card px-3 py-2 text-sm">
              <div className="flex justify-between gap-3">
                <span className="truncate">{f.file.name}</span>
                <span className={`shrink-0 tabular-nums ${f.estado === "error" ? "text-red-300" : "text-muted"}`}>
                  {f.estado === "lista"
                    ? "Lista"
                    : f.estado === "subiendo"
                      ? f.avance >= 100 ? "Guardando…" : `${Math.round(f.avance)} %`
                      : f.estado === "error"
                        ? "Error"
                        : `${(f.file.size / 1048576).toFixed(1)} MB`}
                </span>
              </div>
              {f.nota && <p className="mt-0.5 text-xs text-muted">{f.nota}</p>}
              {f.estado === "subiendo" && (
                <div className="mt-2 h-1 rounded-full bg-line">
                  <div className="h-1 rounded-full bg-accent transition-all" style={{ width: `${f.avance}%` }} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {!subiendo && filas.length > 0 && !pendientes.length ? (
        <button onClick={onCerrar} className="boton-principal mt-5 w-full py-2.5">
          Cerrar
        </button>
      ) : (
        <button onClick={subir} disabled={!pendientes.length || subiendo} className="boton-principal mt-5 w-full py-2.5">
          {subiendo ? "Subiendo…" : pendientes.length > 1 ? `Subir ${pendientes.length} canciones` : "Subir canción"}
        </button>
      )}
    </Dialogo>
  );
}
