"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AlLlegar from "@/components/AlLlegar";
import Barra from "@/components/Barra";
import Editar from "@/components/Editar";
import Entrada from "@/components/Entrada";
import Icono from "@/components/Iconos";
import Lista from "@/components/Lista";
import { AgregarALista, NombreLista } from "@/components/Listas";
import Sonando from "@/components/Sonando";
import Subir from "@/components/Subir";
import Voz from "@/components/Voz";
import { api } from "@/lib/api";
import { borrarClave, guardarClave, leerClave } from "@/lib/clave";
import { cancionesDemo, listasDemo } from "@/lib/demo";
import { simple } from "@/lib/formato";
import type { Lista as ListaMusica, Song } from "@/lib/types";
import { useDescargas } from "@/lib/useDescargas";
import { useListas } from "@/lib/useListas";
import { usePlayer } from "@/lib/usePlayer";
import { interpretar } from "@/lib/voz";

type Modo = "cargando" | "entrada" | "biblioteca" | "demo";
type Orden = "recientes" | "titulo" | "artista";
const COPIA = "musichome-biblioteca"; // para abrir la biblioteca sin internet
interface Aviso {
  texto: string;
  accion?: { nombre: string; hacer: () => void };
}

export default function Home() {
  const [modo, setModo] = useState<Modo>("cargando");
  const [avisoClave, setAvisoClave] = useState("");
  const [songs, setSongs] = useState<Song[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [vista, setVista] = useState("todas"); // "todas", "favoritas", "descargadas" o el id de una lista
  const [sinRed, setSinRed] = useState(false);
  const [orden, setOrden] = useState<Orden>("recientes");
  const [casaLista, setCasaLista] = useState(false);
  const [panel, setPanel] = useState<"subir" | "sonando" | "llegar" | "nueva" | "nombre" | "voz" | null>(null);
  const [editando, setEditando] = useState<Song | null>(null);
  const [agregando, setAgregando] = useState<Song | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const buscador = useRef<HTMLInputElement>(null);

  const avisar = useCallback((texto: string) => setAviso({ texto }), []);
  const demo = modo === "demo";
  const d = useDescargas(avisar);
  const r = usePlayer(avisar, d.fuente);
  const { listas, setListas, ...l } = useListas(avisar, demo);
  const abierta = listas.find((x) => x.id === vista);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(t);
  }, [aviso]);

  const esperandoRed = useRef(false);
  esperandoRed.current = sinRed;
  const cargar = useCallback(async () => {
    const [res, susListas] = await Promise.all([api.canciones().catch(() => null), api.listas().catch(() => null)]);
    if (res?.ok) {
      setSongs(await res.json());
      setListas(susListas ?? []);
      if (!susListas) avisar("No se pudieron cargar tus listas.");
      setSinRed(false);
      setAvisoClave("");
      setModo("biblioteca");
      return;
    }
    if (esperandoRed.current && res?.status !== 401) return; // aún sin conexión: se reintenta
    const copia = !res && localStorage.getItem(COPIA);
    if (copia) {
      const c = JSON.parse(copia);
      setSongs(c.songs);
      setListas(c.listas);
      setSinRed(true);
      setVista("descargadas");
      setModo("biblioteca");
      return;
    }
    if (res?.status === 401) borrarClave();
    setAvisoClave(res?.status === 401 ? "Clave incorrecta." : "No se pudo cargar la biblioteca. Intenta más tarde.");
    setModo("entrada");
  }, [avisar, setListas]);

  const abrirDemo = useCallback(() => {
    setSongs(cancionesDemo);
    setListas(listasDemo);
    setModo("demo");
  }, [setListas]);

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (q.has("voz")) setPanel("voz"); // acceso directo del celular
    if (q.has("demo")) abrirDemo();
    else if (leerClave()) cargar();
    else setModo("entrada");
  }, [cargar, abrirDemo]);

  const restaurar = useRef(r.restaurar);
  restaurar.current = r.restaurar;
  const cargadas = useRef(songs);
  cargadas.current = songs;
  useEffect(() => {
    if (modo === "biblioteca") restaurar.current(cargadas.current);
  }, [modo]);

  useEffect(() => {
    if (modo !== "biblioteca" || sinRed) return;
    try {
      localStorage.setItem(COPIA, JSON.stringify({ songs, listas }));
    } catch {}
  }, [modo, sinRed, songs, listas]);

  // Al volver la conexión se actualiza sola.
  useEffect(() => {
    if (!sinRed) return;
    const alVolver = () => setTimeout(cargar, 1000);
    const id = setInterval(() => navigator.onLine && !document.hidden && cargar(), 15_000);
    addEventListener("online", alVolver);
    return () => {
      removeEventListener("online", alVolver);
      clearInterval(id);
    };
  }, [sinRed, cargar]);

  const salir = () => {
    r.olvidar();
    d.borrarTodas();
    localStorage.removeItem(COPIA);
    if (r.enCasa) r.cambiarSalida(false);
    r.detener();
    if (!demo) borrarClave();
    if (location.search) history.replaceState(null, "", "/");
    setSongs([]);
    setBusqueda("");
    setListas([]);
    setSinRed(false);
    setVista("todas");
    setModo("entrada");
  };

  // ¿Está encendido el programa que conecta con el Google Home?
  useEffect(() => {
    if (modo !== "biblioteca") return;
    const ver = async () => {
      if (document.hidden) return;
      const d = await fetch("/api/status", { cache: "no-store" })
        .then((x) => x.json())
        .catch(() => null);
      setCasaLista(!!d?.online);
    };
    ver();
    const id = setInterval(ver, 15_000);
    return () => clearInterval(id);
  }, [modo]);

  const visibles = useMemo(() => {
    const palabras = simple(busqueda).split(/\s+/).filter(Boolean);
    const porId = new Map(songs.map((s) => [s.id, s]));
    const base = abierta ? abierta.songs.map((id) => porId.get(id)).filter((s): s is Song => !!s) : songs;
    const lista = base.filter((s) => {
      if (vista === "favoritas" && !s.favorite) return false;
      if (vista === "descargadas" && !d.ids.has(s.id)) return false;
      const texto = simple(`${s.title} ${s.artist} ${s.album}`);
      return palabras.every((p) => texto.includes(p));
    });
    if (abierta) return lista; // una lista conserva su propio orden
    const comparar = (a: string, b: string) => a.localeCompare(b, "es", { numeric: true, sensitivity: "base" });
    return lista.sort((a, b) =>
      orden === "titulo"
        ? comparar(a.title, b.title)
        : orden === "artista"
          ? comparar(a.artist, b.artist) || comparar(a.title, b.title)
          : b.uploadedAt.localeCompare(a.uploadedAt)
    );
  }, [songs, busqueda, vista, abierta, d.ids, orden]);

  const reemplazar = (song: Song) => {
    setSongs((l) => l.map((s) => (s.id === song.id ? song : s)));
    r.actualizar(song);
  };

  const favorita = async (song: Song) => {
    const antes = songs.find((s) => s.id === song.id) ?? song;
    const nueva = { ...antes, favorite: !antes.favorite };
    reemplazar(nueva);
    if (demo) return;
    try {
      await api.editar(song.id, { favorite: nueva.favorite });
    } catch {
      reemplazar(antes);
      avisar("No se pudo guardar el cambio.");
    }
  };

  const quitar = async (song: Song) => {
    try {
      await api.quitar(song.id);
    } catch {
      return avisar("No se pudo quitar la canción.");
    }
    setSongs((l) => l.filter((s) => s.id !== song.id));
    r.quitar(song.id);
    d.borrar(song);
    setAviso({
      texto: `Quitaste «${song.title}».`,
      accion: {
        nombre: "Deshacer",
        hacer: async () => {
          try {
            await api.reponer(song);
            setSongs((l) => [...l, song]);
            setAviso(null);
          } catch {
            avisar("No se pudo recuperar la canción.");
          }
        },
      },
    });
  };

  const borrarLista = async (lista: ListaMusica) => {
    setVista("todas");
    if (!(await l.borrar(lista))) return;
    setAviso({
      texto: `Borraste la lista «${lista.name}».`,
      accion: {
        nombre: "Deshacer",
        hacer: () => {
          l.guardar(lista);
          setVista(lista.id);
          setAviso(null);
        },
      },
    });
  };

  const tocar = (i: number) => {
    if (visibles[i].id === r.actual?.id) r.alternar();
    else r.tocar(visibles, i);
  };

  // Cumple lo que se pidió hablando. Devuelve el motivo si no pudo.
  const pedirConVoz = (versiones: string[]): string | void => {
    const base = sinRed ? songs.filter((s) => d.ids.has(s.id)) : songs;
    const p = interpretar(versiones, base, listas);
    if (p.casa && (demo || !casaLista)) return demo ? "En la demostración no hay parlante." : "El parlante no está conectado. Enciende la computadora de casa.";
    const casa = p.casa ?? r.enCasa;
    const donde = casa ? " en el parlante" : "";
    const poner = (lista: Song[], texto: string, mezclar = false) => {
      if (mezclar) r.mezclarTodo(lista, casa);
      else r.tocar(lista, 0, false, casa);
      avisar(texto + donde + ".");
    };
    const hayAlgo = () => (r.actual ? undefined : "No hay nada sonando. Pide una canción primero.");

    switch (p.hacer) {
      case "canciones":
        return poner(p.songs, `Pongo «${p.songs[0].title}»`);
      case "mezclar":
        return base.length ? poner(base, "Pongo tu música mezclada", true) : "Tu biblioteca está vacía. Sube canciones primero.";
      case "favoritas": {
        const f = base.filter((s) => s.favorite);
        return f.length ? poner(f, "Pongo tus favoritas", true) : "Aún no tienes favoritas.";
      }
      case "lista": {
        const suyas = p.lista.songs.map((id) => base.find((s) => s.id === id)).filter((s): s is Song => !!s);
        return suyas.length ? poner(suyas, `Pongo la lista «${p.lista.name}»`) : `La lista «${p.lista.name}» está vacía.`;
      }
      case "salida":
        if (!r.actual) return hayAlgo();
        r.cambiarSalida(casa);
        return avisar(casa ? "Paso la música al parlante." : "Paso la música aquí.");
      case "pausar":
        if (r.sonando) r.alternar();
        return hayAlgo();
      case "seguir":
        if (!r.sonando) r.alternar();
        return hayAlgo();
      case "siguiente":
        r.siguiente();
        return hayAlgo();
      case "anterior":
        r.anterior();
        return hayAlgo();
      case "volumen": {
        const v = Math.min(1, Math.max(0, p.valor ?? r.volumen + (p.cambio ?? 0)));
        r.setVolumen(v);
        return avisar(`Volumen al ${Math.round(v * 100)} %.`);
      }
      case "dormir":
        if (!r.actual) return hayAlgo();
        if (!p.minutos) return "Dime en cuántos minutos.";
        r.setDormir({ fin: Date.now() + p.minutos * 60_000 });
        return avisar(`La música se apaga en ${p.minutos} minutos.`);
      case "megusta":
        if (!r.actual) return hayAlgo();
        if (!songs.find((s) => s.id === r.actual?.id)?.favorite) favorita(r.actual);
        return avisar(`«${r.actual.title}» está en tus favoritas.`);
      case "quesuena":
        return r.actual ? avisar(`Suena «${r.actual.title}», de ${r.actual.artist}.`) : hayAlgo();
      default:
        return p.busque ? `No encontré «${p.busque}» en tu biblioteca.` : "No entendí. Intenta otra vez.";
    }
  };

  // Atajos de teclado
  const atajo = useRef<(e: KeyboardEvent) => void>(() => {});
  atajo.current = (e) => {
    const en = e.target as HTMLElement;
    if (e.ctrlKey || e.metaKey || e.altKey || en.closest("input, select, textarea, [role=menu]")) return;
    const ocupado = editando || agregando || (panel && panel !== "sonando");
    if (e.key === "/" && !panel && !ocupado) {
      e.preventDefault();
      buscador.current?.focus();
    } else if (!r.actual || ocupado) return;
    else if (e.key === " " && !en.closest("button, a")) {
      e.preventDefault();
      r.alternar();
    } else if (e.key === "ArrowRight") r.buscarEn(r.posicion + 10);
    else if (e.key === "ArrowLeft") r.buscarEn(r.posicion - 10);
    else if (e.key.toLowerCase() === "n") r.siguiente();
    else if (e.key.toLowerCase() === "p") r.anterior();
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => atajo.current(e);
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, []);

  if (modo === "cargando") return <main className="min-h-[100dvh]" aria-busy="true" />;
  if (modo === "entrada")
    return (
      <Entrada
        aviso={avisoClave}
        onDemo={abrirDemo}
        onClave={async (c) => {
          guardarClave(c);
          await cargar();
        }}
      />
    );

  return (
    <div className="flex h-[100dvh] flex-col">
      <audio {...r.audioProps} preload="metadata" />

      <header className="shrink-0 border-b border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icono.svg" alt="" className="h-8 w-8" />
            <h1 className="text-lg font-bold tracking-tight">MusicHome</h1>
          </div>
          <label className="relative order-last w-full sm:order-none sm:w-auto sm:flex-1">
            <span className="sr-only">Buscar en la biblioteca</span>
            <Icono n="buscar" c="pointer-events-none absolute left-3 top-1/2 w-5 h-5 -translate-y-1/2 text-muted" />
            <input
              ref={buscador}
              type="search"
              placeholder="Buscar por título, artista o álbum"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="campo pl-10"
            />
          </label>
          <div className="ml-auto flex items-center gap-1">
            <button onClick={() => setPanel("voz")} aria-label="Pedir música con la voz" title="Pedir música con la voz" className="boton-icono text-accent">
              <Icono n="microfono" c="w-6 h-6" />
            </button>
            {!demo && !sinRed && (
              <button onClick={() => setPanel("subir")} className="boton-principal flex items-center gap-2 px-4 py-2 text-sm">
                <Icono n="subir" c="w-4 h-4" /> Subir
              </button>
            )}
            <button onClick={salir} aria-label="Salir" title={d.ids.size ? "Salir y borrar las descargas" : "Salir"} className="boton-icono">
              <Icono n="salir" />
            </button>
          </div>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl px-2 pb-6 pt-4 sm:px-4">
          {demo && (
            <p className="mx-2 mb-4 rounded-xl bg-card px-4 py-3 text-sm leading-relaxed">
              Estás en la demostración: las melodías son de prueba y los cambios no se guardan. En la versión privada se suben
              canciones y se envían al Google Home.
            </p>
          )}

          {sinRed && (
            <p className="mx-2 mb-4 rounded-xl bg-card px-4 py-3 text-sm leading-relaxed">
              Estás sin internet. Puedes escuchar lo que descargaste; lo demás volverá con la conexión.
            </p>
          )}

          <nav aria-label="Listas" className="-mx-2 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-4 sm:px-6">
            {[
              ["todas", "Todas"],
              ["favoritas", "Favoritas"],
              ...(d.ids.size || vista === "descargadas" ? [["descargadas", "Descargadas"]] : []),
              ...listas.map((x) => [x.id, x.name]),
            ].map(([id, nombre]) => (
              <button
                key={id}
                onClick={() => setVista(id)}
                aria-pressed={vista === id}
                className={`h-11 max-w-52 shrink-0 truncate rounded-full px-4 text-sm ${
                  vista === id ? "bg-white font-medium text-bg" : "bg-surface text-muted hover:text-white"
                }`}
              >
                {nombre}
              </button>
            ))}
            {!sinRed && (
              <button onClick={() => setPanel("nueva")} className="flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm text-accent">
                <Icono n="agregar" c="w-4 h-4" /> Nueva lista
              </button>
            )}
          </nav>

          {abierta && (
            <div className="mb-3 flex items-center px-2">
              <h2 className="mr-2 min-w-0 truncate text-2xl font-bold">{abierta.name}</h2>
              {!sinRed && (
                <>
                  <button onClick={() => setPanel("nombre")} aria-label="Cambiar nombre" title="Cambiar nombre" className="boton-icono">
                    <Icono n="editar" />
                  </button>
                  <button onClick={() => borrarLista(abierta)} aria-label="Borrar lista" title="Borrar lista" className="boton-icono">
                    <Icono n="basura" />
                  </button>
                </>
              )}
            </div>
          )}

          <div className="mb-3 flex flex-wrap items-center gap-2 px-2">
            {!abierta && <select
              aria-label="Ordenar"
              value={orden}
              onChange={(e) => setOrden(e.target.value as Orden)}
              className="rounded-lg bg-surface px-3 py-2.5 text-sm"
            >
              <option value="recientes">Más recientes</option>
              <option value="titulo">Por título</option>
              <option value="artista">Por artista</option>
            </select>}
            <button
              onClick={() => r.mezclarTodo(visibles)}
              disabled={!visibles.length}
              className="flex items-center gap-2 rounded-lg bg-surface px-3 py-2 text-sm hover:bg-card disabled:opacity-50"
            >
              <Icono n="mezclar" c="w-5 h-5" /> Mezclar
            </button>
            {d.sePuede && d.avance ? (
              <button onClick={d.parar} className="flex items-center gap-2 rounded-lg bg-surface px-3 py-2 text-sm tabular-nums hover:bg-card">
                <Icono n="cerrar" c="w-5 h-5" /> Descargando {d.avance.hechas + 1} de {d.avance.total}
              </button>
            ) : (
              d.sePuede && !sinRed && vista !== "todas" && visibles.some((s) => !d.ids.has(s.id)) && (
                <button onClick={() => d.descargar(visibles)} className="flex items-center gap-2 rounded-lg bg-surface px-3 py-2 text-sm hover:bg-card">
                  <Icono n="descargar" c="w-5 h-5" /> Descargar
                </button>
              )
            )}

            {!demo && !sinRed && (
              <div className="flex items-center gap-1 sm:ml-auto"><div className="flex rounded-lg bg-surface p-1 text-sm" role="group" aria-label="Dónde suena">
                <button
                  onClick={() => r.cambiarSalida(false)}
                  aria-pressed={!r.enCasa}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 ${!r.enCasa ? "bg-line font-medium" : "text-muted hover:text-white"}`}
                >
                  <Icono n="equipo" c="w-4 h-4" /> Aquí
                </button>
                <button
                  onClick={() =>
                    casaLista
                      ? r.cambiarSalida(true)
                      : avisar("El Google Home no está conectado. Enciende la computadora de casa.")
                  }
                  aria-pressed={r.enCasa}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 ${r.enCasa ? "bg-line font-medium" : "text-muted hover:text-white"}`}
                >
                  <Icono n="casa" c="w-4 h-4" /> Google Home
                  <span className={`h-2 w-2 rounded-full ${casaLista ? "bg-emerald-400" : "bg-line ring-1 ring-muted"}`} />
                  <span className="sr-only">{casaLista ? "conectado" : "sin conexión"}</span>
                </button>
              </div>
                <button onClick={() => setPanel("llegar")} aria-label="Música al llegar a casa" title="Música al llegar a casa" className="boton-icono">
                  <Icono n="ajustes" />
                </button>
              </div>
            )}
          </div>

          {visibles.length > 0 ? (
            <>
              <Lista
                songs={visibles}
                actual={r.actual}
                sonando={r.sonando}
                demo={demo || sinRed}
                descargadas={d.ids}
                puedeDescargar={d.sePuede}
                enLista={!!abierta}
                onLista={setAgregando}
                onSacar={(s) => abierta && l.guardar({ ...abierta, songs: abierta.songs.filter((x) => x !== s.id) })}
                onDescarga={(s) => (d.ids.has(s.id) ? d.borrar(s) : d.descargar([s]))}
                onTocar={tocar}
                onFavorita={favorita}
                onDespues={(s) => {
                  const habia = !!r.actual;
                  r.despues(s);
                  if (habia) avisar(`«${s.title}» sonará después.`);
                }}
                onArtista={setBusqueda}
                onEditar={setEditando}
                onQuitar={quitar}
              />
              <p className="px-2 pt-4 text-sm text-muted">
                {visibles.length} {visibles.length === 1 ? "canción" : "canciones"}
              </p>
            </>
          ) : (
            <div className="px-4 py-20 text-center">
              <p className="font-medium">
                {busqueda ? "No hay canciones con esa búsqueda." : abierta ? "Esta lista está vacía." : vista === "favoritas" ? "Aún no tienes favoritas." : vista === "descargadas" ? "No tienes canciones descargadas." : "Tu biblioteca está vacía."}
              </p>
              <p className="mt-1 text-sm text-muted">
                {busqueda ? (
                  <button onClick={() => setBusqueda("")} className="text-accent underline underline-offset-4">
                    Borrar la búsqueda
                  </button>
                ) : abierta ? (
                  "En el menú de una canción, elige «Agregar a una lista»."
                ) : vista === "favoritas" ? (
                  "Toca el corazón de una canción para guardarla aquí."
                ) : vista === "descargadas" ? (
                  "En el menú de una canción, elige «Descargar» para escucharla sin internet."
                ) : (
                  "Sube tus archivos de música para empezar."
                )}
              </p>
            </div>
          )}
        </div>
      </main>

      <div aria-live="polite" className="pointer-events-none relative z-30">
        {aviso && (
          <div className="pointer-events-auto absolute bottom-3 left-1/2 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-4 rounded-xl bg-white px-4 py-3 text-sm text-bg shadow-xl">
            <span>{aviso.texto}</span>
            {aviso.accion && (
              <button onClick={aviso.accion.hacer} className="shrink-0 font-semibold underline underline-offset-4">
                {aviso.accion.nombre}
              </button>
            )}
          </div>
        )}
      </div>

      <Barra r={r} onAbrir={() => setPanel("sonando")} />

      {panel === "sonando" && r.actual && (
        <Sonando
          r={r}
          favorita={!!songs.find((s) => s.id === r.actual?.id)?.favorite}
          onFavorita={favorita}
          onCerrar={() => setPanel(null)}
        />
      )}
      {panel === "subir" && (
        <Subir
          onCerrar={() => setPanel(null)}
          onSubida={(song) => setSongs((l) => [...l.filter((s) => s.id !== song.id), song])}
        />
      )}
      {panel === "voz" && (
        <Voz
          ejemplos={[
            `Pon ${songs[0]?.title ?? "una canción"}`,
            ...(listas[0] ? [`Pon la lista ${listas[0].name}`] : []),
            demo ? "Pon mis favoritas" : "Pon mis favoritas en el parlante",
            "Siguiente",
            "Volumen al 40",
            "Apaga en 30 minutos",
          ]}
          onPedido={pedirConVoz}
          onEscuchar={r.atenuar}
          onCerrar={() => setPanel(null)}
        />
      )}
      {panel === "llegar" && <AlLlegar listas={listas} conectado={casaLista} avisar={avisar} onCerrar={() => setPanel(null)} />}
      {panel === "nueva" && <NombreLista onGuardar={(n) => setVista(l.crear(n))} onCerrar={() => setPanel(null)} />}
      {panel === "nombre" && abierta && (
        <NombreLista inicial={abierta.name} onGuardar={(name) => l.guardar({ ...abierta, name })} onCerrar={() => setPanel(null)} />
      )}
      {agregando && (
        <AgregarALista song={agregando} listas={listas} onCambiar={l.guardar} onCrear={l.crear} onCerrar={() => setAgregando(null)} />
      )}
      {editando && (
        <Editar
          song={editando}
          onCerrar={() => setEditando(null)}
          onGuardar={async (cambios, caratula) => {
            try {
              reemplazar(await api.editar(editando.id, cambios));
              if (caratula) reemplazar(await api.caratula(editando.id, caratula));
              return true;
            } catch {
              avisar("No se pudieron guardar los cambios.");
              return false;
            }
          }}
        />
      )}
    </div>
  );
}
