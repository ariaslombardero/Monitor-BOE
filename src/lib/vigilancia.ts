// Cruce opcional con la lista de deudores. La lista se pega o se importa, se guarda solo en este navegador
// (localStorage) y nunca se envía a ningún servidor: el cruce se hace aquí, con los datos ya descargados.
import type { DetalleEdicto, Deudor } from './boe.js';
import { deudoresDe } from './deudores.js';
import { buscarNifs, claveNif, esNifValido, sinControl } from './nif.js';

export interface Vigilado {
  /** NIF normalizado (12345678Z), si la línea lo tiene. */
  nif: string | null;
  /** Nombre o razón social, si la línea lo tiene. */
  nombre: string | null;
  /** La línea tal como se pegó, para mostrarla. */
  original: string;
}

/** nif_numero: el edicto publica el CIF/DNI/NIE con la letra o el carácter de control equivocados y coincide el número. */
export type TipoCoincidencia = 'nif' | 'nif_numero' | 'nif_parcial' | 'nombre';

export interface Coincidencia {
  tipo: TipoCoincidencia;
  vigilado: Vigilado;
}

const CLAVE = 'monitor-boe:vigilancia';

/** Mayúsculas, sin tildes, sin signos y sin la forma de sociedad: para comparar nombres. */
export function normalizarNombre(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase()
    .replace(/\b(?:S\.?\s?L\.?\s?U|S\.?\s?L\.?\s?L|S\.?\s?L\.?\s?P|S\.?\s?L|S\.?\s?A\.?\s?U|S\.?\s?A|S\.?\s?COOP(?:\.?\s?GALEGA)?|C\.?\s?B|SOCIEDAD LIMITADA(?: UNIPERSONAL)?|SOCIEDAD ANONIMA)\.?(?=\s|$)/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const PARTICULAS = new Set(['DE', 'DEL', 'LA', 'LOS', 'LAS', 'Y', 'DA', 'DO', 'DOS', 'E']);
/** Palabras significativas del nombre, sin partículas. */
const listaPalabras = (s: string) => normalizarNombre(s).split(' ').filter((p) => p.length > 1 && !PARTICULAS.has(p));
/** Palabras del nombre, ordenadas: «PEREZ GOMEZ, MARIA» = «MARIA PEREZ GOMEZ». */
const palabras = (s: string) => listaPalabras(s).sort().join(' ');

/**
 * ¿Aparecen todas las palabras del nombre juntas, en cualquier orden, en el texto? Con tres palabras o más se
 * admite alguna palabra intercalada; con solo dos («Exemplo Hoteles») tienen que ir seguidas, para que «María
 * Exemplo» no coincida con «María Proba Exemplo Souto».
 */
function nombreEnTexto(nombre: string[], texto: string[]): boolean {
  if (nombre.length < 2) return false;
  const ventana = nombre.length >= 3 ? nombre.length + 2 : 2;
  const buscadas = new Set(nombre);
  for (let i = 0; i < texto.length; i++) {
    if (!buscadas.has(texto[i])) continue;
    const trozo = new Set(texto.slice(i, i + ventana));
    if (nombre.every((p) => trozo.has(p))) return true;
  }
  return false;
}

/**
 * Lee una lista pegada o importada: una persona o empresa por línea, con NIF, nombre o los dos, separados por
 * punto y coma, tabulador o coma. Se ignoran las líneas vacías y la de cabecera.
 */
export function leerLista(texto: string): Vigilado[] {
  const res: Vigilado[] = [];
  const vistos = new Set<string>();
  for (const linea of texto.split(/\r?\n/)) {
    const original = linea.trim().replace(/^[;,\t|\s]+|[;,\t|\s]+$/g, '');
    if (!original || /^(nif|dni|cif|nombre|deudor|raz[oó]n)/i.test(original) && !buscarNifs(original.toUpperCase()).some((n) => n.valido)) continue;
    const celdas = original.split(/[;\t|]|,(?=\s*[^\s])/).map((c) => c.trim().replace(/^"|"$/g, '')).filter(Boolean);
    let nif: string | null = null;
    const resto: string[] = [];
    for (const c of celdas) {
      const k = claveNif(c);
      if (!nif && esNifValido(k)) nif = k;
      else if (!nif && /^[XYZ\d][\d.\s-]{6,}[A-Z]?$/i.test(c)) nif = k; // NIF sin letra o con letra errónea: se compara igual
      else resto.push(c);
    }
    // Un NIF dentro de una celda con texto («MARIA PEREZ 12345678Z»)
    if (!nif) {
      const n = buscarNifs(original.toUpperCase()).find((x) => x.valido);
      if (n) {
        nif = n.nif;
        resto.splice(0, resto.length, original.slice(0, n.inicio) + original.slice(n.inicio + n.original.length));
      }
    }
    const nombre = resto.join(' ').replace(/\s+/g, ' ').trim();
    const v: Vigilado = { nif, nombre: normalizarNombre(nombre).split(' ').length >= 2 || (nombre && !nif) ? nombre : null, original };
    if (!v.nif && !v.nombre) continue;
    const clave = `${v.nif ?? ''}|${v.nombre ? palabras(v.nombre) : ''}`;
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    res.push(v);
  }
  return res;
}

/** ¿Encaja un NIF tapado («12XXXX78Z», «***4567**») con un NIF completo? */
export function encajaParcial(parcial: string, nif: string): boolean {
  const p = parcial.toUpperCase().replace(/[\s-]/g, '');
  const n = nif.toUpperCase();
  if (p.length !== n.length) return false;
  let visibles = 0;
  for (let i = 0; i < p.length; i++) {
    if (p[i] === 'X' || p[i] === '*') continue;
    if (p[i] !== n[i]) return false;
    visibles++;
  }
  return visibles >= 3;
}

type DatosCruce = Pick<DetalleEdicto, 'nifs' | 'nifNoValido' | 'nifParcial' | 'deudor' | 'informacion_adicional' | 'destinatarios'> & { nif?: string | null; deudores?: Deudor[] };

/** Índice de la lista para cruzar rápido muchos edictos. */
export function prepararLista(lista: Vigilado[]) {
  const porNif = new Map<string, Vigilado>();
  const porNumero = new Map<string, Vigilado>();
  const conNombre: { v: Vigilado; palabras: string; lista: string[] }[] = [];
  for (const v of lista) {
    if (v.nif) {
      porNif.set(v.nif, v);
      // Un DNI apuntado sin letra («11111111») ya es el número
      porNumero.set(/^\d{8}$/.test(v.nif) ? v.nif : sinControl(v.nif), v);
    }
    if (v.nombre) conNombre.push({ v, palabras: palabras(v.nombre), lista: listaPalabras(v.nombre) });
  }
  return { porNif, porNumero, conNombre, lista };
}
export type ListaPreparada = ReturnType<typeof prepararLista>;

/** Coincidencias de un edicto con la lista: primero por NIF, después por NIF tapado y por nombre. */
export function cruzar(d: DatosCruce, l: ListaPreparada): Coincidencia[] {
  const res: Coincidencia[] = [];
  const ya = new Set<Vigilado>();
  const anotar = (tipo: TipoCoincidencia, v: Vigilado) => {
    if (ya.has(v)) return;
    ya.add(v);
    res.push({ tipo, vigilado: v });
  };
  for (const n of d.nifs) {
    const v = l.porNif.get(n);
    if (v) anotar('nif', v);
  }
  const deudores = deudoresDe({ ...d, nif: d.nif ?? null });
  for (const { nif, control } of deudores) {
    const v = nif && control === 'no_valido' ? l.porNumero.get(sinControl(nif)) : undefined;
    if (v) anotar('nif_numero', v);
  }
  for (const { nif, control } of deudores) if (nif && control === 'parcial') for (const v of l.lista) if (v.nif && encajaParcial(nif, v.nif)) anotar('nif_parcial', v);
  if (l.conNombre.length) {
    const nombres = deudores.flatMap((x) => (x.nombre ? palabras(x.nombre) : []));
    const texto = listaPalabras(`${d.informacion_adicional} ${d.destinatarios ?? ''}`);
    for (const { v, palabras: p, lista: nombre } of l.conNombre) {
      if (nombres.includes(p) || nombreEnTexto(nombre, texto)) anotar('nombre', v);
    }
  }
  return res;
}

// ── Guardado en este navegador ──────────────────────────────────────────────
export function cargarLista(): Vigilado[] {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
export function guardarLista(lista: Vigilado[]) {
  try {
    if (lista.length) localStorage.setItem(CLAVE, JSON.stringify(lista));
    else localStorage.removeItem(CLAVE);
  } catch {
    // Sin almacenamiento (modo privado): la lista vale solo mientras la página está abierta
  }
}
