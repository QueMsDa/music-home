"use client";

import { useState } from "react";

interface Props {
  aviso: string;
  onClave: (clave: string) => Promise<void>;
}

export default function ClaveForm({ aviso, onClave }: Props) {
  const [clave, setClave] = useState("");
  const [enviando, setEnviando] = useState(false);

  return (
    <div className="flex-1 flex items-center justify-center p-6">
      <form
        className="bg-card rounded-2xl p-6 w-full max-w-sm"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!clave.trim()) return;
          setEnviando(true);
          await onClave(clave.trim());
          setEnviando(false);
        }}
      >
        <h2 className="text-lg font-semibold">Biblioteca privada</h2>
        <label htmlFor="clave" className="block text-muted text-sm mt-1 mb-4">
          Escribe tu clave para ver, subir y reproducir tu música.
        </label>
        <input
          id="clave"
          type="password"
          autoComplete="current-password"
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          className="w-full bg-surface border border-gray-700 rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-accent"
        />
        {aviso && <p role="alert" className="text-red-400 text-sm mt-3">{aviso}</p>}
        <button
          type="submit"
          disabled={!clave.trim() || enviando}
          className="mt-4 w-full bg-accent text-black font-semibold py-2 rounded-lg hover:bg-green-400 disabled:opacity-40 transition-colors"
        >
          {enviando ? "Comprobando..." : "Entrar"}
        </button>
      </form>
    </div>
  );
}
