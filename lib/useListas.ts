"use client";

import { useState } from "react";
import { api } from "./api";
import type { Lista } from "./types";

const ordenar = (l: Lista[]) => [...l].sort((a, b) => a.name.localeCompare(b.name, "es"));

// Los cambios se ven al instante; si el servidor falla, se deshacen.
export function useListas(avisar: (t: string) => void, demo: boolean) {
  const [listas, setListas] = useState<Lista[]>([]);
  const poner = (l: Lista) => setListas((v) => ordenar([...v.filter((x) => x.id !== l.id), l]));
  const sacar = (id: string) => setListas((v) => v.filter((x) => x.id !== id));

  const guardar = async (l: Lista) => {
    const antes = listas.find((x) => x.id === l.id);
    poner(l);
    if (demo) return;
    try {
      await api.guardarLista(l);
    } catch {
      if (antes) poner(antes);
      else sacar(l.id);
      avisar("No se pudo guardar la lista.");
    }
  };

  const crear = (name: string, songs: string[] = []) => {
    const lista = { id: crypto.randomUUID(), name, songs };
    guardar(lista);
    return lista.id;
  };

  const borrar = async (l: Lista) => {
    sacar(l.id);
    if (demo) return true;
    try {
      await api.borrarLista(l.id);
      return true;
    } catch {
      poner(l);
      avisar("No se pudo borrar la lista.");
      return false;
    }
  };

  return { listas, setListas, guardar, crear, borrar };
}
