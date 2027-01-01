// Toca en el parlante la música guardada en esta PC, sin subirla a internet.
// Uso: node tocar-pc.js lista.txt [volumen 0-100]     (lista.txt: un archivo por línea)
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os");
const { Client, DefaultMediaReceiver } = require("castv2-client");
const { buscarEnRed } = require("./presencia");
const { parlante } = JSON.parse(fs.readFileSync(path.join(__dirname, "config.json"), "utf8"));
const canciones = fs.readFileSync(process.argv[2], "utf8").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && fs.existsSync(l));
const volumen = Number(process.argv[3] ?? 35) / 100;
const TIPOS = { ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".flac": "audio/flac", ".ogg": "audio/ogg", ".wav": "audio/wav" };
const tipo = (f) => TIPOS[path.extname(f).toLowerCase()] ?? "audio/mpeg";
const log = (...x) => console.log(new Date().toLocaleTimeString("es-PE"), ...x);
const fin = (m) => (log(m), process.exit());
const p = (f) => new Promise((ok, mal) => f((e, v) => (e ? mal(e) : ok(v))));
for (let i = canciones.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  [canciones[i], canciones[j]] = [canciones[j], canciones[i]];
}

(async () => {
  const ip = await buscarEnRed(parlante);
  if (!ip || !canciones.length) return fin(ip ? "No hay canciones." : "No encuentro el parlante.");
  const yo = Object.values(os.networkInterfaces()).flat().find((n) => n.family === "IPv4" && n.address.startsWith(ip.replace(/\d+$/, "")))?.address;
  let pedidos = 0;
  const srv = http.createServer((q, r) => {
    const f = canciones[Number(q.url.slice(1).split(".")[0])];
    // Solo el parlante, y solo las canciones de la lista.
    if (q.socket.remoteAddress.replace("::ffff:", "") !== ip || !f) return r.writeHead(404).end();
    if (!pedidos++) log("El parlante ya está leyendo la música.");
    const { size } = fs.statSync(f);
    const m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range || "");
    const a = m ? Number(m[1]) : 0, b = m && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (a > b) return r.writeHead(416, { "Content-Range": `bytes */${size}` }).end();
    r.writeHead(m ? 206 : 200, { "Content-Type": tipo(f), "Content-Length": b - a + 1, "Accept-Ranges": "bytes", ...(m && { "Content-Range": `bytes ${a}-${b}/${size}` }) });
    if (q.method === "HEAD") return r.end();
    fs.createReadStream(f, { start: a, end: b }).on("error", () => r.destroy()).pipe(r);
  });
  await new Promise((ok) => srv.listen(0, yo, ok));
  const c = new Client();
  c.on("error", (e) => fin("Se cortó la conexión: " + e.message));
  await new Promise((ok) => c.connect(ip, ok));
  if ((await p((f) => c.getStatus(f))).applications?.some((a) => !a.isIdleScreen)) return fin("El parlante ya está en uso: no lo interrumpo.");
  await p((f) => c.setVolume({ level: volumen }, f));
  const rep = await p((f) => c.launch(DefaultMediaReceiver, f));
  let i = 0, fallos = 0, estado = "";
  const tocar = async () => {
    const f = canciones[i];
    const title = path.basename(f, path.extname(f)).replace(/^\d+[.\s-]+/, "").replace(/\.{3,}/g, " - ").replace(/\s+/g, " ").trim();
    try {
      await p((ok) => rep.load({ contentId: `http://${yo}:${srv.address().port}/${i}${path.extname(f)}`, contentType: tipo(f), streamType: "BUFFERED", metadata: { metadataType: 3, title } }, { autoplay: true }, ok));
      fallos = 0;
      log(`Canción ${i + 1} de ${canciones.length}:`, title);
    } catch (e) {
      log("No se pudo:", title, e.message);
      if (++fallos >= 3) return fin("Tres fallos seguidos.");
      siguiente();
    }
  };
  const siguiente = () => (++i < canciones.length ? tocar() : fin("Se acabó la música."));
  rep.on("status", (s) => {
    if (s?.playerState && s.playerState !== estado) log("Estado:", (estado = s.playerState), s.idleReason ?? "");
    if (s?.playerState === "IDLE" && s.idleReason === "FINISHED") siguiente();
  });
  rep.on("close", () => fin("Detenido desde el parlante u otra app."));
  tocar();
})().catch((e) => fin("Error: " + e.message));
