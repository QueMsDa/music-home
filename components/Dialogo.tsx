"use client";

import { useEffect, useRef } from "react";
import Icono from "./Iconos";

interface Props {
  titulo: string;
  onCerrar: () => void;
  children: React.ReactNode;
  completo?: boolean;
}

// <dialog> nativo: atrapa el foco, se cierra con Escape y bloquea lo de atrás.
export default function Dialogo({ titulo, onCerrar, children, completo }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={titulo}
      onCancel={(e) => {
        e.preventDefault();
        onCerrar();
      }}
      onClick={(e) => e.target === ref.current && onCerrar()}
      className={
        completo
          ? "m-0 h-[100dvh] max-h-none w-full max-w-none bg-bg text-inherit"
          : "m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-surface text-inherit backdrop:bg-black/70"
      }
    >
      <div className={completo ? "flex h-full flex-col" : "p-5"}>
        <div className={`flex items-center justify-between ${completo ? "px-4 pt-3 sm:px-8 sm:pt-5" : "mb-4"}`}>
          <h2 className="text-lg font-semibold">{titulo}</h2>
          <button onClick={onCerrar} aria-label="Cerrar" className="boton-icono -mr-2">
            <Icono n={completo ? "bajar" : "cerrar"} c="w-6 h-6" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
