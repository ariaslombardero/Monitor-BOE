// Historial de búsquedas y edictos ya vistos, solo en este navegador (localStorage). No guarda datos personales
// de los edictos: solo qué se buscó, cuántos edictos salieron y sus referencias BOE-J.
import { sumarDias, type Fecha } from './boe.js';
import type { PeticionBusqueda } from './busqueda.js';
import type { Ambito } from './teju.js';

export interface EntradaHistorial {
  id: string;
  /** ISO de cuándo se hizo. */
  cuando: string;
  ambito: Ambito;
  desde: Fecha;
  hasta: Fecha;
  total: number;
  coincidencias: number;
}

const CLAVE_HISTORIAL = 'monitor-boe:historial';
const CLAVE_VISTOS = 'monitor-boe:vistos';
const CLAVE_PREFERENCIAS = 'monitor-boe:preferencias';
const MAXIMO = 20;

function leer<T>(clave: string, defecto: T): T {
  try {
    const v = localStorage.getItem(clave);
    return v ? (JSON.parse(v) as T) : defecto;
  } catch {
    return defecto;
  }
}
function escribir(clave: string, valor: unknown) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
  } catch {
    // Sin almacenamiento: no se recuerda
  }
}

export const cargarHistorial = () => leer<EntradaHistorial[]>(CLAVE_HISTORIAL, []);

export function guardarEnHistorial(e: Omit<EntradaHistorial, 'id' | 'cuando'>): EntradaHistorial[] {
  const nueva: EntradaHistorial = { ...e, id: `${Date.now()}`, cuando: new Date().toISOString() };
  const lista = [nueva, ...cargarHistorial().filter((x) => !(x.ambito === e.ambito && x.desde === e.desde && x.hasta === e.hasta))].slice(0, MAXIMO);
  escribir(CLAVE_HISTORIAL, lista);
  return lista;
}

export function borrarHistorial(): EntradaHistorial[] {
  try {
    localStorage.removeItem(CLAVE_HISTORIAL);
  } catch {
    // Nada que borrar
  }
  return [];
}

/** Petición que repite exactamente una búsqueda del historial. */
export const peticionDe = (e: EntradaHistorial): PeticionBusqueda =>
  e.desde === e.hasta ? { ambito: e.ambito, modo: 'dia', desde: e.desde } : { ambito: e.ambito, modo: 'rango', desde: e.desde, hasta: e.hasta };

// ── Edictos ya vistos, para la marca «Nuevo» ─────────────────────────────────
/** Referencia BOE-J → fecha del suplemento. Se olvidan los de más de 5 meses. */
export const cargarVistos = () => leer<Record<string, Fecha>>(CLAVE_VISTOS, {});

export function anotarVistos(edictos: { id: string; fecha: Fecha }[], hoy: Fecha) {
  const v = cargarVistos();
  const limite = sumarDias(hoy, -150);
  for (const [id, f] of Object.entries(v)) if (f < limite) delete v[id];
  for (const e of edictos) v[e.id] = e.fecha;
  escribir(CLAVE_VISTOS, v);
}

// ── Preferencias ─────────────────────────────────────────────────────────────
export interface Preferencias {
  idioma?: 'gallego' | 'castellano';
  ambito?: Ambito;
}
export const cargarPreferencias = () => leer<Preferencias>(CLAVE_PREFERENCIAS, {});
export const guardarPreferencias = (p: Preferencias) => escribir(CLAVE_PREFERENCIAS, { ...cargarPreferencias(), ...p });
