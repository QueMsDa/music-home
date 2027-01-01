import type { Song } from "@/lib/types";

// Carátula dibujada a partir del álbum: las canciones del mismo álbum comparten colores.
export default function Caratula({ song, c }: { song: Song; c: string }) {
  if (song.cover)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={song.cover} alt="" loading="lazy" className={`${c} shrink-0 bg-card object-cover`} />;
  const base = song.album && song.album !== "Sin álbum" && song.album !== "Demostración" ? song.album : song.title;
  let h = 7;
  for (const ch of base) h = (h * 31 + ch.codePointAt(0)!) % 9973;
  const tono = h % 360;
  const r = 14 + (h % 9);
  return (
    <svg viewBox="0 0 64 64" className={`${c} shrink-0`} aria-hidden="true">
      <rect width="64" height="64" fill={`hsl(${tono} 42% 30%)`} />
      <circle cx={18 + (h % 28)} cy={20 + (h % 22)} r={r + 12} fill={`hsl(${(tono + 35) % 360} 52% 44%)`} />
      <circle cx={18 + (h % 28)} cy={20 + (h % 22)} r={r} fill={`hsl(${(tono + 70) % 360} 62% 62%)`} />
      <path d={`M0 ${46 + (h % 7)}Q16 ${38 + (h % 9)} 32 46T64 44V64H0Z`} fill={`hsl(${tono} 45% 18%)`} />
    </svg>
  );
}
