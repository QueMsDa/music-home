"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Dialogo from "./Dialogo";
import Icono from "./Iconos";

// El dictado del navegador no está en los tipos de TypeScript.
interface Resultado { isFinal: boolean; length: number; [i: number]: { transcript: string } }
interface Dictado {
  lang: string; interimResults: boolean; maxAlternatives: number;
  onresult: (e: { results: { length: number; [i: number]: Resultado } }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
  start(): void; abort(): void;
}
type Ventana = { SpeechRecognition?: new () => Dictado; webkitSpeechRecognition?: new () => Dictado };

const ERRORES: Record<string, string> = {
  "not-allowed": "El micrófono está bloqueado. Dale permiso a esta página en el navegador.",
  "audio-capture": "No encuentro un micrófono.",
  "no-speech": "No te escuché. Toca el micrófono e intenta otra vez.",
  network: "El dictado no está disponible en este navegador o no hay internet. Prueba con Chrome, o escribe aquí abajo.",
};
ERRORES["service-not-allowed"] = ERRORES.network;
const SIN_DICTADO = "Este navegador no tiene dictado. Abre MusicHome en Chrome, o escribe aquí abajo.";

interface Props {
  ejemplos: string[];
  // Devuelve un texto si no pudo cumplir el pedido; nada si lo hizo.
  onPedido: (versiones: string[]) => string | void;
  onEscuchar: (activo: boolean) => void;
  onCerrar: () => void;
}

export default function Voz({ ejemplos, onPedido, onEscuchar, onCerrar }: Props) {
  const [oyendo, setOyendo] = useState(false);
  const [dicho, setDicho] = useState("");
  const [nota, setNota] = useState("");
  const [escrito, setEscrito] = useState("");
  const dictado = useRef<Dictado | null>(null);
  const props = useRef({ onPedido, onEscuchar, onCerrar });
  props.current = { onPedido, onEscuchar, onCerrar };

  const pedir = useCallback((versiones: string[]) => {
    const problema = props.current.onPedido(versiones);
    if (problema) setNota(problema);
    else props.current.onCerrar();
  }, []);

  const parar = useCallback(() => {
    const d = dictado.current;
    dictado.current = null;
    d?.abort();
    setOyendo(false);
    props.current.onEscuchar(false);
  }, []);

  const escuchar = useCallback(() => {
    const v = window as unknown as Ventana;
    const Clase = v.SpeechRecognition ?? v.webkitSpeechRecognition;
    if (!Clase) return setNota(SIN_DICTADO);
    parar();
    const d = new Clase();
    dictado.current = d;
    d.lang = "es-PE";
    d.interimResults = true;
    d.maxAlternatives = 5;
    d.onresult = (e) => {
      if (dictado.current !== d) return;
      const r = e.results[e.results.length - 1];
      setDicho(r[0].transcript);
      if (!r.isFinal) return;
      const versiones = Array.from({ length: r.length }, (_, i) => r[i].transcript);
      parar();
      pedir(versiones);
    };
    d.onerror = (e) => {
      if (dictado.current !== d) return;
      parar();
      if (e.error !== "aborted") setNota(ERRORES[e.error] ?? "No se pudo escuchar. Intenta otra vez.");
    };
    d.onend = () => {
      if (dictado.current !== d) return;
      parar();
      setNota((n) => n || ERRORES["no-speech"]);
    };
    setDicho("");
    setNota("");
    setOyendo(true);
    props.current.onEscuchar(true);
    try {
      d.start();
    } catch {
      parar();
      setNota(ERRORES.network);
    }
  }, [parar, pedir]);

  useEffect(() => {
    escuchar();
    return parar;
  }, [escuchar, parar]);

  return (
    <Dialogo titulo="Pide tu música" onCerrar={onCerrar}>
      <div className="flex flex-col items-center text-center">
        <button
          onClick={oyendo ? parar : escuchar}
          aria-label={oyendo ? "Dejar de escuchar" : "Hablar"}
          className={`flex h-24 w-24 items-center justify-center rounded-full ${oyendo ? "oyendo bg-accent text-bg" : "bg-card text-accent hover:bg-line"}`}
        >
          <Icono n="microfono" c="w-10 h-10" />
        </button>
        <p aria-live="polite" className="mt-5 min-h-14 text-lg font-medium">
          {dicho ? `«${dicho}»` : oyendo ? "Te escucho…" : ""}
          {nota && <span className="mt-1 block text-sm font-normal text-muted">{nota}</span>}
        </p>
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!escrito.trim()) return;
          parar();
          setDicho(escrito);
          setNota("");
          pedir([escrito]);
        }}
      >
        <input aria-label="Escribe tu pedido" placeholder="O escríbelo" value={escrito} onChange={(e) => setEscrito(e.target.value)} className="campo min-w-0" />
        <button aria-label="Pedir" className="boton-principal shrink-0 px-3.5">
          <Icono n="play" />
        </button>
      </form>
      <p className="mt-5 text-sm text-muted">Puedes decir:</p>
      <ul className="mt-1 space-y-1 text-sm">
        {ejemplos.map((x) => <li key={x}>«{x}»</li>)}
      </ul>
    </Dialogo>
  );
}
