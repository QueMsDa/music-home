"use client";

import { useState } from "react";

interface Props {
  aviso: string;
  onClave: (clave: string) => Promise<void>;
  onDemo: () => void;
}

export default function Entrada({ aviso, onClave, onDemo }: Props) {
  const [clave, setClave] = useState("");
  const [enviando, setEnviando] = useState(false);

  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-5xl flex-col justify-center gap-10 px-5 py-10 md:flex-row md:items-center md:gap-16">
      <div className="flex-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icono.svg" alt="" className="mb-6 h-14 w-14" />
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">MusicHome</h1>
        <p className="mt-4 max-w-md text-lg leading-relaxed text-muted">
          Mi biblioteca de música en la nube. Suena en el navegador o en el Google Home de mi casa, sin Spotify.
        </p>
        <button onClick={onDemo} className="boton-principal mt-7 px-6 py-3 text-base">
          Ver la demostración
        </button>
        <p className="mt-3 text-sm text-muted">Con cuatro melodías de prueba. No hace falta clave.</p>
      </div>

      <form
        className="w-full rounded-2xl bg-surface p-6 md:max-w-sm"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!clave.trim()) return;
          setEnviando(true);
          await onClave(clave.trim());
          setEnviando(false);
        }}
      >
        <h2 className="text-lg font-semibold">Biblioteca privada</h2>
        <label htmlFor="clave" className="mb-2 mt-4 block text-sm text-muted">
          Clave
        </label>
        <input
          id="clave"
          type="password"
          autoComplete="current-password"
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          className="campo"
        />
        {aviso && (
          <p role="alert" className="mt-3 text-sm text-red-300">
            {aviso}
          </p>
        )}
        <button
          type="submit"
          disabled={!clave.trim() || enviando}
          className="mt-4 w-full rounded-lg bg-card py-2.5 font-semibold transition-colors hover:bg-line disabled:opacity-50"
        >
          {enviando ? "Comprobando…" : "Entrar"}
        </button>
      </form>
    </main>
  );
}
