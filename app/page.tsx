"use client";

import { useEffect, useState, useCallback } from "react";
import Player from "@/components/Player";
import Library from "@/components/Library";
import UploadModal from "@/components/UploadModal";
import BridgeStatus from "@/components/BridgeStatus";
import ClaveForm from "@/components/ClaveForm";
import { leerClave, guardarClave, borrarClave } from "@/lib/clave";
import type { Song } from "@/lib/types";


export default function Home() {
  const [songs, setSongs] = useState<Song[]>([]);
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [queueIndex, setQueueIndex] = useState(0);
  const [showUpload, setShowUpload] = useState(false);
  const [castActive, setCastActive] = useState(false);
  const [castReady, setCastReady] = useState(false);
  const [search, setSearch] = useState("");
  const [conClave, setConClave] = useState(false);
  const [aviso, setAviso] = useState("");

  const fetchSongs = useCallback(async () => {
    const res = await fetch("/api/songs", {
      headers: { "x-api-key": leerClave() },
    }).catch(() => null);

    if (res?.ok) {
      setSongs(await res.json());
      setAviso("");
      setConClave(true);
      return;
    }
    if (res?.status === 401) borrarClave();
    setConClave(false);
    setAviso(res?.status === 401 ? "Clave incorrecta." : "No se pudo cargar la biblioteca. Intenta más tarde.");
  }, []);

  const entrar = async (clave: string) => {
    guardarClave(clave);
    await fetchSongs();
  };

  useEffect(() => {
    if (leerClave()) fetchSongs();
    setCastReady(true);
  }, [fetchSongs]);

  const filtered = songs.filter(
    (s) =>
      s.title.toLowerCase().includes(search.toLowerCase()) ||
      s.artist.toLowerCase().includes(search.toLowerCase())
  );

  const play = (song: Song) => {
    const idx = filtered.findIndex((s) => s.id === song.id);
    setQueueIndex(idx);
    setCurrentSong(song);
    setCastActive(false);
  };

  const sendCommand = (body: object) =>
    fetch("/api/command", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": leerClave() },
      body: JSON.stringify(body),
    });

  const cast = async (song: Song) => {
    setCastActive(true);
    setCurrentSong(song);
    await sendCommand({
      action: "play",
      songUrl: song.url,
      songTitle: song.title,
      songArtist: song.artist,
    });
  };

  const next = () => {
    if (filtered.length === 0) return;
    const nextIdx = (queueIndex + 1) % filtered.length;
    setQueueIndex(nextIdx);
    const nextSong = filtered[nextIdx];
    setCurrentSong(nextSong);
    if (castActive) cast(nextSong);
  };

  const prev = () => {
    if (filtered.length === 0) return;
    const prevIdx = (queueIndex - 1 + filtered.length) % filtered.length;
    setQueueIndex(prevIdx);
    const prevSong = filtered[prevIdx];
    setCurrentSong(prevSong);
    if (castActive) cast(prevSong);
  };

  const handleCastVolume = async (vol: number) => {
    await sendCommand({ action: "volume", volume: vol });
  };

  const deleteSong = async (song: Song) => {
    if (!confirm(`¿Eliminar "${song.title}"?`)) return;
    await fetch("/api/songs", {
      method: "DELETE",
      headers: { "Content-Type": "application/json", "x-api-key": leerClave() },
      body: JSON.stringify({ id: song.id }),
    });
    setSongs((s) => s.filter((x) => x.id !== song.id));
    if (currentSong?.id === song.id) setCurrentSong(null);
  };

  return (
    <div className="flex flex-col h-screen">
      {/* Header */}
      <header className="bg-surface border-b border-gray-800 px-6 py-4 flex items-center gap-4 shrink-0">
        <h1 className="text-white font-bold text-xl tracking-tight">MusicHome</h1>
        <div className="flex-1 max-w-md">
          <input
            type="text"
            placeholder="Buscar canciones..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-card border border-gray-700 rounded-lg px-4 py-2 text-sm text-white placeholder-muted focus:outline-none focus:border-accent"
          />
        </div>
        <div className="ml-auto flex items-center gap-4">
          <BridgeStatus />
          {castActive && (
            <div className="flex items-center gap-2 text-accent text-sm">
              <span className="w-2 h-2 bg-accent rounded-full animate-pulse" />
              Google Home activo
            </div>
          )}
          <span className="text-muted text-sm">{songs.length} canciones</span>
          <button
            onClick={() => setShowUpload(true)}
            disabled={!conClave}
            className="bg-accent text-black font-semibold px-4 py-2 rounded-lg hover:bg-green-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-sm"
          >
            + Subir música
          </button>
        </div>
      </header>

      {/* Column headers */}
      <div className="shrink-0 px-6 pt-4 pb-2">
        <h2 className="text-muted text-xs uppercase tracking-widest font-semibold">
          Tu biblioteca
        </h2>
      </div>

      {/* Library */}
      {conClave ? (
        <Library
          songs={filtered}
          currentSong={currentSong}
          onPlay={play}
          onCast={cast}
          onDelete={deleteSong}
          castReady={castReady}
        />
      ) : (
        <ClaveForm aviso={aviso} onClave={entrar} />
      )}

      {/* Player */}
      <Player
        song={currentSong}
        queue={filtered}
        onNext={next}
        onPrev={prev}
        castActive={castActive}
        onCastVolume={handleCastVolume}
      />

      {/* Upload modal */}
      {showUpload && (
        <UploadModal
          onClose={() => setShowUpload(false)}
          onUploaded={(song) => {
            setSongs((s) => [...s, song]);
            setShowUpload(false);
          }}
        />
      )}
    </div>
  );
}
