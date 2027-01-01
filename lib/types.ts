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
