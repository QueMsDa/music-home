// ¿Está un aparato (el teléfono o el parlante) en la red de casa? Se le manda un paquete suelto y se mira si Windows
// pudo resolver su dirección física. Funciona aunque el teléfono ignore el ping.
const dgram = require("dgram");
const { execFile } = require("child_process");

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const normal = (mac) => mac.toLowerCase().replace(/:/g, "-");

const tabla = () =>
  new Promise((ok) => execFile("arp", ["-a"], { windowsHide: true, encoding: "latin1" }, (e, out) => ok(e ? "" : out.toLowerCase())));

async function tocar(ips) {
  const s = dgram.createSocket("udp4");
  s.on("error", () => {});
  for (const ip of ips) s.send(Buffer.from([0]), 9, ip, () => {});
  await esperar(4000);
  s.close();
}

// Devuelve la IP actual del aparato, o null si no está.
async function buscarEnRed({ mac, ip }) {
  const red = ip.replace(/\.\d+$/, "");
  const ver = async () =>
    (await tabla()).split("\n").find((l) => l.includes(normal(mac)))?.trim().split(/\s+/)[0] ?? null;
  await tocar([ip]);
  let en = await ver();
  if (!en) {
    await tocar(Array.from({ length: 254 }, (_, i) => `${red}.${i + 1}`)); // pudo cambiar de dirección
    en = await ver();
  }
  return en;
}

// Decide cuándo cuenta como llegada. Sin haberlo visto antes no se sabe: no es una llegada.
function crearPresencia(minutosFuera) {
  let visto = null;
  return (esta, ahora = Date.now()) => {
    if (!esta) return false;
    const llega = visto !== null && ahora - visto >= minutosFuera * 60_000;
    visto = ahora;
    return llega;
  };
}

module.exports = { buscarEnRed, crearPresencia };
