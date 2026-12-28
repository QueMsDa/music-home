import { createHash, timingSafeEqual } from "crypto";

const digest = (value: string) => createHash("sha256").update(value).digest();

// Si API_SECRET no está configurada, no se deja pasar a nadie.
export function claveValida(clave: string | null | undefined): boolean {
  const secreta = process.env.API_SECRET?.trim();
  if (!secreta || !clave) return false;
  return timingSafeEqual(digest(clave.trim()), digest(secreta));
}
