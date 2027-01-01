export interface Song {
  id: string;
  title: string;
  artist: string;
  album: string;
  url: string;
  contentType: string;
  size: number;
  uploadedAt: string;
  duration?: number; // segundos
  favorite?: boolean;
  cover?: string;
}

export interface Lista {
  id: string;
  name: string;
  songs: string[]; // ids, en orden
}

export interface Llegada {
  active: boolean;
  source: string; // "todas", "favoritas" o el id de una lista
  from: number; // hora de Perú, 0 a 23
  to: number;
  volume: number;
}

export interface Command {
  action: "play" | "pause" | "stop" | "resume" | "volume" | "play_queue";
  songUrl?: string;
  songTitle?: string;
  songArtist?: string;
  volume?: number;
  queue?: Song[];       // cola completa (para play_queue)
  queueIndex?: number;  // posición actual en la cola
  timestamp: number;
}
