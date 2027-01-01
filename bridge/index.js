const fs = require("fs");
const path = require("path");
const net = require("net");
const { Client, DefaultMediaReceiver } = require("castv2-client");
const { buscarEnRed, crearPresencia } = require("./presencia");

const config = JSON.parse(fs.readFileSync(process.env.BRIDGE_CONFIG || path.join(__dirname, "config.json"), "utf8"));
const REGISTRO = path.join(__dirname, "registro.txt");
const log = (...x) => {
  const linea = `${new Date().toLocaleString("es-PE")}  ${x.join(" ")}\n`;
  process.stdout.write(linea);
  try {
    if (fs.existsSync(REGISTRO) && fs.statSync(REGISTRO).size > 300_000) fs.renameSync(REGISTRO, REGISTRO + ".viejo");
    fs.appendFileSync(REGISTRO, linea);
  } catch {}
};

// Una sola copia a la vez.
const candado = net.createServer().listen(config.puertoCandado || 41877, "127.0.0.1");
candado.on("error", () => {
  log("Ya hay otra copia funcionando.");
  process.exit(0);
});

const clave = fs.readFileSync(config.archivoClave, "utf8").trim().split(/\s+/).pop();

async function pedir(ruta, method = "GET", body) {
  const r = await fetch(config.app + ruta, {
    method,
    headers: { "Content-Type": "application/json", "x-api-key": clave },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (r.status === 401) throw new Error("la clave no es correcta");
  if (!r.ok) throw new Error(`el servidor respondió ${r.status}`);
  return r.json();
}

// ─── Parlante ───────────────────────────────────────────────────────────────

let ipParlante = config.parlante.ip;
let cliente = null;
let reproductor = null;
let cola = [];
let indice = 0;
let cargando = false;
let fallos = 0;

function soltar() {
  const c = cliente;
  cliente = reproductor = null;
  cargando = false;
  try {
    c?.close();
  } catch {}
}

const promesa = (f) => new Promise((ok, mal) => f((e, v) => (e ? mal(e) : ok(v))));

function abrir(ip) {
  return new Promise((ok, mal) => {
    const c = new Client();
    const t = setTimeout(() => {
      c.close();
      mal(new Error("el parlante no responde"));
    }, 6000);
    c.on("error", (e) => {
      clearTimeout(t);
      if (cliente === c) {
        log("Se perdió la conexión con el parlante:", e.message);
        soltar();
      }
      mal(e);
    });
    c.connect(ip, () => {
      clearTimeout(t);
      ok(c);
    });
  });
}

async function conectar() {
  if (cliente) return cliente;
  try {
    cliente = await abrir(ipParlante);
  } catch (e) {
    // El router pudo cambiarle la dirección. Se busca por la dirección física: el nombre puede repetirse.
    const otra = await buscarEnRed({ mac: config.parlante.mac, ip: ipParlante });
    if (!otra || otra === ipParlante) throw e;
    ipParlante = otra;
    cliente = await abrir(ipParlante);
  }
  return cliente;
}

const TIPOS = { mp3: "audio/mpeg", flac: "audio/flac", wav: "audio/wav", ogg: "audio/ogg", aac: "audio/aac", m4a: "audio/mp4" };
const tipo = (song) => song.contentType || TIPOS[new URL(song.url).pathname.split(".").pop().toLowerCase()] || "audio/mpeg";

async function tocar(song) {
  cargando = true;
  try {
    const c = await conectar();
    if (!reproductor) {
      reproductor = await promesa((f) => c.launch(DefaultMediaReceiver, f));
      const este = reproductor;
      este.on("status", (s) => {
        if (este === reproductor && !cargando && s?.playerState === "IDLE" && s.idleReason === "FINISHED") siguiente();
      });
      este.on("close", () => {
        if (este === reproductor) soltar(); // otra aplicación tomó el parlante
      });
    }
    await promesa((f) =>
      reproductor.load(
        {
          contentId: song.url,
          contentType: tipo(song),
          streamType: "BUFFERED",
          metadata: {
            metadataType: 3,
            title: song.title,
            artist: song.artist,
            albumName: song.album || "",
            images: song.cover ? [{ url: song.cover }] : [],
          },
        },
        { autoplay: true },
        f
      )
    );
    fallos = 0;
    log("Suena:", song.title, "—", song.artist);
    return true;
  } catch (e) {
    log("No se pudo reproducir", song.title + ":", e.message);
    soltar();
    return false;
  } finally {
    cargando = false;
  }
}

const guardarEstado = () => pedir("/api/state", "POST", { queue: cola, queueIndex: indice }).catch(() => {});

async function siguiente() {
  if (!cola.length) return;
  indice = (indice + 1) % cola.length;
  if (await tocar(cola[indice])) return guardarEstado();
  if (++fallos < 3) return siguiente();
  log("Tres fallos seguidos: me detengo.");
  cola = [];
  fallos = 0;
}

async function obedecer(o) {
  log("Orden:", o.action);
  if (o.action === "play_queue" || o.action === "play") {
    cola = o.queue?.length ? o.queue : [{ url: o.songUrl, title: o.songTitle ?? "Sin título", artist: o.songArtist ?? "Desconocido" }];
    indice = o.queueIndex ?? 0;
    fallos = 0;
    if (typeof o.volume === "number") {
      await conectar();
      await promesa((f) => cliente.setVolume({ level: o.volume }, f));
    }
    if (await tocar(cola[indice])) await guardarEstado();
  } else if (o.action === "volume") {
    await conectar();
    await promesa((f) => cliente.setVolume({ level: o.volume }, f));
  } else if (o.action === "stop") {
    cola = [];
    if (cliente && reproductor) await promesa((f) => cliente.stop(reproductor, f)).catch(() => {});
    soltar();
  } else if (reproductor && o.action === "pause") await promesa((f) => reproductor.pause(f));
  else if (reproductor && o.action === "resume") await promesa((f) => reproductor.play(f));
}

// ─── Órdenes de la app ──────────────────────────────────────────────────────

let ultima = 0;
let atentoHasta = 0;
let ultimoError = "";

async function revisar() {
  try {
    const o = await pedir(`/api/command?since=${ultima || 1}`);
    if (o) {
      const primera = !ultima;
      ultima = o.timestamp;
      // Al encender la PC no se repite una orden vieja.
      if (!primera || Date.now() - o.timestamp < 60_000) {
        atentoHasta = Date.now() + 5 * 60_000;
        await obedecer(o);
      }
    } else if (!ultima) ultima = 1;
    if (ultimoError) log("Conexión recuperada.");
    ultimoError = "";
  } catch (e) {
    if (e.message !== ultimoError) log("Aviso:", e.message);
    ultimoError = e.message;
  }
  // Rápido mientras se usa y tranquilo el resto: la base gratis tiene un límite mensual.
  setTimeout(revisar, Date.now() < atentoHasta ? config.ritmoRapido || 3000 : config.ritmo || 10_000);
}

const avisarEstado = () => pedir("/api/status", "POST").catch(() => {});

// ─── Llegada del teléfono ───────────────────────────────────────────────────

const esLlegada = crearPresencia(config.minutosFuera ?? 30);
let estaba = null;

// Si el parlante ya está sonando con otra aplicación, no se interrumpe.
async function parlanteLibre() {
  const c = await conectar();
  const s = await promesa((f) => c.getStatus(f));
  return !(s.applications || []).some((a) => !a.isIdleScreen);
}

async function vigilar() {
  try {
    const ip = await buscarEnRed(config.telefono);
    if (ip) config.telefono.ip = ip;
    if (!!ip !== estaba) log(ip ? "El teléfono está en casa." : "El teléfono no está en la red.");
    estaba = !!ip;
    if (esLlegada(!!ip)) {
      log("Llegaste a casa.");
      if (!(await parlanteLibre())) log("El parlante ya está en uso: no lo interrumpo.");
      else {
        const r = await pedir("/api/trigger/wifi");
        log(r.ok ? `Pongo música (${r.totalSongs} canciones).` : `No pongo música: ${r.reason}.`);
        atentoHasta = Date.now() + 60_000;
      }
    }
  } catch (e) {
    log("Aviso al revisar el teléfono:", e.message);
  }
  setTimeout(vigilar, config.ritmoTelefono || 30_000);
}

process.on("uncaughtException", (e) => {
  log("Error:", e.message);
  soltar();
});
process.on("unhandledRejection", (e) => log("Error:", e?.message ?? e));

candado.on("listening", () => {
  log(`Iniciado. Parlante: ${config.parlante.nombre}.`);
  avisarEstado();
  setInterval(avisarEstado, 60_000);
  revisar();
  vigilar();
});
