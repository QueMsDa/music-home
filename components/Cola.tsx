"use client";

import { useEffect, useRef, useState } from "react";
import type { Reproductor } from "@/lib/usePlayer";
import { tiempo } from "@/lib/formato";
import Caratula from "./Caratula";
import Icono from "./Iconos";

// Lo que falta por sonar. Se ordena arrastrando el asa o con las flechas del teclado.
export default function Cola({ r }: { r: Reproductor }) {
  const siguen = r.cola.slice(r.indice + 1, r.indice + 101);
  const [arrastre, setArrastre] = useState<{ id: string; de: number; dy: number; alto: number } | null>(null);
  const inicio = useRef(0);
  const ref = useRef(arrastre);
  ref.current = arrastre;
  const mover = useRef(r.mover);
  mover.current = r.mover;
  const primera = useRef(0);
  primera.current = r.indice + 1;
  const activo = !!arrastre;

  useEffect(() => {
    if (!activo) return;
    const sigue = (e: PointerEvent) => setArrastre((a) => a && { ...a, dy: e.clientY - inicio.current });
    const suelta = (e: PointerEvent) => {
      const a = ref.current;
      if (a && e.type === "pointerup") {
        const salto = Math.round((e.clientY - inicio.current) / a.alto);
        if (salto) mover.current(primera.current + a.de, primera.current + a.de + salto);
      }
      setArrastre(null);
    };
    addEventListener("pointermove", sigue);
    addEventListener("pointerup", suelta);
    addEventListener("pointercancel", suelta);
    return () => {
      removeEventListener("pointermove", sigue);
      removeEventListener("pointerup", suelta);
      removeEventListener("pointercancel", suelta);
    };
  }, [activo]);

  if (!siguen.length)
    return (
      <p className="px-2 text-sm text-muted">
        {r.repetir === "no" && !r.enCasa ? "No hay más canciones en la cola." : "La cola vuelve a empezar."}
      </p>
    );

  const destino = arrastre && Math.min(siguen.length - 1, Math.max(0, arrastre.de + Math.round(arrastre.dy / arrastre.alto)));
  const corre = (i: number) => {
    if (!arrastre || destino === null) return 0;
    if (i === arrastre.de) return arrastre.dy;
    if (i > arrastre.de && i <= destino) return -arrastre.alto;
    if (i < arrastre.de && i >= destino) return arrastre.alto;
    return 0;
  };

  return (
    <ol>
      {siguen.map((s, i) => (
        <li
          key={s.id}
          style={{ transform: arrastre ? `translateY(${corre(i)}px)` : undefined }}
          className={`flex items-center rounded-xl ${arrastre?.id === s.id ? "relative z-10 bg-card shadow-xl" : `hover:bg-surface ${activo ? "transition-transform" : ""}`}`}
        >
          {!r.enCasa && (
            <button
              aria-label={`Mover ${s.title}. Usa las flechas arriba y abajo`}
              onPointerDown={(e) => {
                if (e.button) return;
                inicio.current = e.clientY;
                setArrastre({ id: s.id, de: i, dy: 0, alto: e.currentTarget.closest("li")!.offsetHeight });
              }}
              onKeyDown={(e) => {
                const paso = { ArrowUp: -1, ArrowDown: 1 }[e.key];
                if (!paso) return;
                e.preventDefault();
                r.mover(r.indice + 1 + i, r.indice + 1 + i + paso);
              }}
              className="flex h-11 w-9 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-muted hover:text-white"
            >
              <Icono n="arrastrar" />
            </button>
          )}
          <button
            onClick={() => r.irA(r.indice + 1 + i)}
            aria-label={`Reproducir ${s.title}`}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-2 pr-2 text-left"
          >
            <Caratula song={s} c="h-10 w-10 rounded-md" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{s.title}</span>
              <span className="block truncate text-xs text-muted">{s.artist}</span>
            </span>
            <span className="text-xs tabular-nums text-muted">{s.duration ? tiempo(s.duration) : ""}</span>
          </button>
          {!r.enCasa && (
            <button onClick={() => r.quitar(s.id)} aria-label={`Sacar ${s.title} de la cola`} className="boton-icono">
              <Icono n="cerrar" c="w-4 h-4" />
            </button>
          )}
        </li>
      ))}
    </ol>
  );
}
