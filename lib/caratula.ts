import type { Song } from "./types";

const LADO = 512;

export async function reducir(imagen: Blob): Promise<Blob> {
  const url = URL.createObjectURL(imagen);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const corte = Math.min(img.naturalWidth, img.naturalHeight);
    const lado = Math.min(LADO, corte);
    const cv = document.createElement("canvas");
    cv.width = cv.height = lado;
    const g = cv.getContext("2d")!;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, lado, lado);
    g.drawImage(img, (img.naturalWidth - corte) / 2, (img.naturalHeight - corte) / 2, corte, corte, 0, 0, lado, lado);
    return await new Promise((ok, mal) => cv.toBlob((b) => (b ? ok(b) : mal(new Error("sin imagen"))), "image/jpeg", 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Lee los datos que trae el propio archivo, incluida la carátula.
export async function leerArchivo(file: Blob): Promise<{ datos: Partial<Song>; caratula?: Blob }> {
  try {
    const { parseBlob } = await import("music-metadata");
    const { common } = await parseBlob(file, { skipPostHeaders: true });
    const datos: Partial<Song> = {};
    if (common.title?.trim()) datos.title = common.title.trim();
    if (common.artist?.trim()) datos.artist = common.artist.trim();
    if (common.album?.trim()) datos.album = common.album.trim();
    const foto = common.picture?.[0];
    const caratula = foto && (await reducir(new Blob([new Uint8Array(foto.data)], { type: foto.format })).catch(() => undefined));
    return { datos, caratula };
  } catch {
    return { datos: {} };
  }
}
