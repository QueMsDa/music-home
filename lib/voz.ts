import { simple } from "./formato";
import type { Lista, Song } from "./types";

export type Pedido = { casa?: boolean } & (
  | { hacer: "pausar" | "seguir" | "siguiente" | "anterior" | "mezclar" | "favoritas" | "megusta" | "quesuena" | "salida" }
  | { hacer: "volumen"; valor?: number; cambio?: number }
  | { hacer: "dormir"; minutos: number }
  | { hacer: "lista"; lista: Lista }
  | { hacer: "canciones"; songs: Song[] }
  | { hacer: "nada"; busque: string }
);

const limpiar = (t: string) => simple(t).replace(/[^a-z0-9ñ\s]/g, " ").replace(/\s+/g, " ").trim();
const RELLENO = new Set("el la los las lo de del un una unos y en a con por cancion canciones tema temas musica grupo banda artista disco album algo".split(" "));
// Escribe igual lo que suena igual: «Saphy» y «safi», «Arjona» y «Arhona».
const sonido = (p: string) =>
  p.replace(/ph/g, "f").replace(/sh|ch/g, "x").replace(/qu|ck|c(?![ei])/g, "k").replace(/[zc]/g, "s").replace(/ll/g, "i")
    .replace(/g(?=[ei])/g, "j").replace(/h/g, "").replace(/v/g, "b").replace(/y/g, "i").replace(/(.)\1/g, "$1") || p;
const palabras = (t: string) => {
  const todas = limpiar(t).split(" ").filter(Boolean);
  const utiles = todas.filter((p) => !RELLENO.has(p));
  return (utiles.length ? utiles : todas).map(sonido);
};

// Parecido entre dos palabras, de 0 a 1: el dictado no siempre escribe bien los nombres.
function parecido(a: string, b: string): number {
  if (a === b) return 1;
  const corta = Math.min(a.length, b.length);
  if (corta >= 4 && (a.startsWith(b) || b.startsWith(a))) return 0.9;
  if (corta < 3) return 0;
  let fila = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i];
    for (let j = 1; j <= b.length; j++)
      nueva[j] = Math.min(nueva[j - 1] + 1, fila[j] + 1, fila[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    fila = nueva;
  }
  const p = 1 - fila[b.length] / Math.max(a.length, b.length);
  return p >= 0.6 ? p : 0;
}

function puntaje(pedidas: string[], texto: string): number {
  const hay = palabras(texto);
  const suma = pedidas.reduce((s, p) => s + Math.max(0, ...hay.map((h) => parecido(p, h))), 0);
  // Un toque a favor de los títulos que no traen muchas palabras de más.
  return suma / pedidas.length + Math.min(1, pedidas.length / (hay.length || 1)) * 0.05;
}

const MINIMO = 0.68;

export function buscar(texto: string, songs: Song[]): { songs: Song[]; nota: number } {
  const pedidas = palabras(texto);
  if (!pedidas.length) return { songs: [], nota: 0 };
  const con = songs
    .map((song) => ({ song, nota: Math.max(puntaje(pedidas, song.title), puntaje(pedidas, `${song.title} ${song.artist} ${song.album}`)) }))
    .sort((a, b) => b.nota - a.nota);
  const mejor = con[0]?.nota ?? 0;
  if (mejor < MINIMO) return { songs: [], nota: mejor };
  const elegidas = con.filter((c) => c.nota >= Math.max(MINIMO, mejor - 0.12)).map((c) => c.song);
  // Después de lo pedido sigue el mismo artista.
  const { artist } = elegidas[0];
  const mas = artist === "Desconocido" ? [] : songs.filter((s) => s.artist === artist && !elegidas.includes(s));
  return { songs: [...elegidas, ...mas], nota: mejor };
}

const PARLANTE = /\b(en|por) (el |mi |la )?(google home|google|parlante|altavoz|bocina|casa|cuarto|dormitorio)$/;
const AQUI = /\b(aqui|en (el |mi |la |este |esta )?(telefono|celular|compu|computadora|pc|equipo))$/;
const PONER = /^(pon|ponme|poneme|ponle|poner|pone|toca|tocame|tocar|reproduce|reproducir|reproduci|escuchar|busca|buscar|coloca|quiero (escuchar|oir)|quisiera (escuchar|oir)|me pones)\b/;

const ORDENES: [RegExp, (m: RegExpMatchArray) => Pedido][] = [
  [/^((en )?pausa|pausar|para|parar|parala|detente|deten|detener|alto|stop|callate|silencio|apaga|apagar)( (la|toda la) (musica|cancion))?$/, () => ({ hacer: "pausar" })],
  [/^(sigue|seguir|segui|continua|continuar|reanuda|reanudar|play|dale)( (la|con la) (musica|cancion))?$/, () => ({ hacer: "seguir" })],
  [/^(la )?(siguiente|proxima|otra|salta|saltar|cambia|cambiar|adelanta)( (la|esta|de))?( (cancion|tema))?$/, () => ({ hacer: "siguiente" })],
  [/^(la )?(anterior|atras|regresa|regresar|retrocede)( (a )?(la )?(cancion|tema|anterior))*$/, () => ({ hacer: "anterior" })],
  [/^(el )?volumen (a |al |en )?(\d{1,3})( por ciento)?$/, (m) => ({ hacer: "volumen", valor: Math.min(100, Number(m[3])) / 100 })],
  [/^(sube|subi|subir|subele|aumenta|mas)( (el|al))?( (volumen|alto|fuerte))?$/, () => ({ hacer: "volumen", cambio: 0.15 })],
  [/^(baja|bajar|bajale|reduce|menos|mas bajo)( (el|al))?( (volumen|alto|fuerte))?$/, () => ({ hacer: "volumen", cambio: -0.15 })],
  [/^(apaga|apagar|apagate|para|temporizador|duerme)( (la|de) musica)? ?(en|de)? (\d{1,3}) minutos?$/, (m) => ({ hacer: "dormir", minutos: Number(m[5]) })],
  [/^(apaga|apagar|apagate|para|temporizador)( la musica)? (en )?(una|1) hora$/, () => ({ hacer: "dormir", minutos: 60 })],
  [/^(me gusta|me encanta|(agrega|guarda|anade)(la)? (esta )?(cancion )?(a|en) (mis )?favorit[ao]s)( esta cancion)?$/, () => ({ hacer: "megusta" })],
  [/^(que|cual|como) (cancion )?(esta )?(suena|sonando|es|se llama)( (esta|esa))?( cancion)?$/, () => ({ hacer: "quesuena" })],
  [/^((mis|las|canciones|musica) )*favorit[ao]s$/, () => ({ hacer: "favoritas" })],
  [/^(mezcla|mezclar|aleatorio|musica|algo|lo que sea|cualquier (cosa|cancion|musica)|algo de musica|(una|alguna) cancion|tod[ao]( la musica)?|todas( las canciones)?|(toda )?(mi|la) musica)( (todo|todas|aleatoria|mezclada))?$/, () => ({ hacer: "mezclar" })],
];

function entender(texto: string, songs: Song[], listas: Lista[]): { pedido: Pedido; nota: number } {
  let t = limpiar(texto)
    .replace(/^((ok|oye|hey|hola|okay) )?(google|musichome|music home|music)\b ?/, "")
    .replace(/^(oye|hey|ok|ya|a ver) /, "")
    .replace(/ ?\bpor ?favor\b ?/, " ")
    .trim();
  let casa: boolean | undefined;
  const original = t;
  if (PARLANTE.test(t)) casa = true;
  else if (AQUI.test(t)) casa = false;
  if (casa !== undefined) t = t.replace(casa ? PARLANTE : AQUI, "").trim();

  const pidePoner = PONER.test(t);
  const resto = t.replace(PONER, "").trim();
  const con = (pedido: Pedido, nota = 2) => ({ pedido: casa === undefined ? pedido : { ...pedido, casa }, nota });

  // Una canción puede llamarse como una orden: si se pidió ponerla y el título es exacto, gana.
  if (pidePoner) {
    const entero = original.replace(PONER, "").trim();
    const deTitulo = (x: string) => (x ? songs.filter((s) => limpiar(s.title) === x) : []);
    const completo = deTitulo(entero);
    if (completo.length) return { pedido: { hacer: "canciones", songs: completo }, nota: 2 };
    const exacta = deTitulo(resto);
    if (exacta.length) return con({ hacer: "canciones", songs: exacta });
  }
  for (const [patron, crear] of ORDENES) {
    const m = resto.match(patron);
    if (m) return con(crear(m));
  }
  if (!resto || /^(ponl[ao]|suena|sonar|cambia|cambialo|pasalo|pasala)$/.test(resto))
    return con({ hacer: casa === undefined ? (pidePoner ? "mezclar" : "nada") : "salida", busque: "" } as Pedido);

  const nombre = resto.replace(/^(mi |la )?(lista|playlist)( de reproduccion)?( llamada| de)? /, "");
  const pideLista = nombre !== resto;
  const lista = listas
    .map((l) => ({ l, nota: puntaje(palabras(nombre), l.name) }))
    .sort((a, b) => b.nota - a.nota)[0];
  const hallado = buscar(resto, songs);
  if (lista && lista.nota >= 0.75 && (pideLista || lista.nota > hallado.nota)) return con({ hacer: "lista", lista: lista.l }, lista.nota);
  if (hallado.songs.length) return con({ hacer: "canciones", songs: hallado.songs }, hallado.nota);

  // «en casa» también puede ser parte del título.
  if (casa !== undefined && resto !== original) {
    const entero = buscar(original.replace(PONER, ""), songs);
    if (entero.songs.length) return { pedido: { hacer: "canciones", songs: entero.songs }, nota: entero.nota };
  }
  return { pedido: { hacer: "nada", busque: resto }, nota: 0 };
}

// El dictado da varias versiones de lo que oyó: se usa la que mejor encaja con la biblioteca.
export function interpretar(versiones: string[], songs: Song[], listas: Lista[]): Pedido {
  const todas = versiones.filter((v) => v.trim()).map((v) => entender(v, songs, listas));
  if (!todas.length) return { hacer: "nada", busque: "" };
  return todas.reduce((a, b) => (b.nota > a.nota ? b : a)).pedido;
}
