// La clave la escribe el dueño y se guarda solo en su navegador.
const NOMBRE = "musichome-clave";

export const leerClave = () => localStorage.getItem(NOMBRE) ?? "";
export const guardarClave = (clave: string) => localStorage.setItem(NOMBRE, clave);
export const borrarClave = () => localStorage.removeItem(NOMBRE);
