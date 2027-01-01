const trazos = {
  play: "M8 5v14l11-7z",
  pausa: "M7 5h4v14H7zM13 5h4v14h-4z",
  siguiente: "M6 5v14l9-7zM16 5h2.5v14H16z",
  anterior: "M18 5v14l-9-7zM5.5 5H8v14H5.5z",
} as const;

const lineas = {
  mezclar: "M4 7h3.5l9 10H20M4 17h3.5l2.6-2.9M13.9 9.9 16.5 7H20M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5",
  repetir: "M17 3l3 3-3 3M20 6H7a3 3 0 0 0-3 3v2M7 21l-3-3 3-3M4 18h13a3 3 0 0 0 3-3v-2",
  corazon: "M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z",
  volumen: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11",
  mudo: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5",
  cola: "M4 6h16M4 11h16M4 16h9M17 14v6l4-3z",
  buscar: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 20 20",
  subir: "M12 16V5M7.5 9.5 12 5l4.5 4.5M5 19h14",
  cerrar: "M6 6l12 12M18 6 6 18",
  bajar: "M6 9l6 6 6-6",
  mas: "M12 6h.01M12 12h.01M12 18h.01",
  casa: "M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM9.5 15.5a3.5 3.5 0 0 1 5 0",
  equipo: "M5 5h14v10H5zM3 19h18",
  descargar: "M12 5v11M7.5 11.5 12 16l4.5-4.5M5 19h14",
  hecho: "M5 12.5l4.5 4.5L19 7.5",
  agregar: "M12 5v14M5 12h14",
  ajustes: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8v4.4M9 14.8v4.4",
  microfono: "M12 15a3.2 3.2 0 0 0 3.2-3.2V7a3.2 3.2 0 0 0-6.4 0v4.8A3.2 3.2 0 0 0 12 15zM5.8 11.5a6.2 6.2 0 0 0 12.4 0M12 17.7V21",
  luna: "M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z",
  arrastrar: "M5 9h14M5 15h14",
  editar: "M5 19h3.5L18.5 9 15 5.5 5 15.5z",
  basura: "M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7",
  salir: "M14 5h5v14h-5M10 8l-4 4 4 4M6 12h9",
} as const;

export type NombreIcono = keyof typeof trazos | keyof typeof lineas;

export default function Icono({ n, c = "w-5 h-5", lleno = false }: { n: NombreIcono; c?: string; lleno?: boolean }) {
  const relleno = n in trazos;
  const d = relleno ? trazos[n as keyof typeof trazos] : lineas[n as keyof typeof lineas];
  return (
    <svg
      viewBox="0 0 24 24"
      className={c}
      aria-hidden="true"
      fill={relleno || lleno ? "currentColor" : "none"}
      stroke={relleno ? "none" : "currentColor"}
      strokeWidth={n === "mas" ? 3 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}
