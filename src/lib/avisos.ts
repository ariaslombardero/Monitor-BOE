// Avisos de un edicto y de una búsqueda. La tarjeta, el TXT, el Excel, el JSON y los informes los toman de aquí, para que
// todos digan lo mismo: quien pasa los datos a mano a su base tiene que verlo en cualquier formato.
import { formatoSospechoso, motivosLeer } from './apartados.js';
import { fechaEs, type EdictoIndice, type IndiceDia } from './boe.js';
import { deudoresDe } from './deudores.js';
import type { Textos } from './i18n.js';

export interface FilaAvisos {
  indice: Partial<Pick<EdictoIndice, 'revisarAmbito'>>;
  detalle: (Parameters<typeof motivosLeer>[0] & { otrosNumeros?: string[] }) | null;
}

/** Hay nombre, pero falta el CIF/DNI/NIE de algún deudor o el juzgado lo ha tapado: un cruce solo por número no lo encuentra. */
export const sinNumeroCompleto = (d: FilaAvisos['detalle']) => !!d && deudoresDe(d).some((x) => x.nombre && (!x.nif || x.control === 'parcial'));

/** Hay que leerlo entero antes de usar sus datos, también si el BOE no lo ha servido. */
export const hayQueLeer = (d: FilaAvisos['detalle'], T: Textos) => !d || motivosLeer(d, T).length > 0;

const minuscula = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Una frase por aviso, sin la palabra AVISO. Vacío si no hay ninguno. */
export function avisosEdicto({ indice, detalle: d }: FilaAvisos, T: Textos): string[] {
  const res: string[] = [];
  if (!d) res.push(T.avisoNoLeido);
  else {
    const motivos = motivosLeer(d, T);
    if (motivos.length) res.push([T.avisoLeer, ...motivos].join(' '));
    if (sinNumeroCompleto(d)) res.push(T.sinNumero);
    if (d.otrosNumeros?.length) res.push(T.otroNumero(d.otrosNumeros.join(', ')));
  }
  if (indice.revisarAmbito) res.push(T.revisarAmbito);
  return res;
}

/** «AVISO: lea el edicto completo. …», para buscarlos por esa palabra. */
export const conPalabra = (avisos: string[], T: Textos) => avisos.map((a) => `${T.avisoPalabra}: ${minuscula(a)}`);

export interface ContextoAvisos {
  /** Edictos encontrados, sin filtros. */
  total?: number;
  dias?: IndiceDia[];
  cancelada?: boolean;
}

/** Lo que hay que saber de toda la descarga. El primero va siempre: la detección puede fallar sin que se note. */
export function avisosGenerales(filas: FilaAvisos[], { total, dias = [], cancelada }: ContextoAvisos, T: Textos): string[] {
  const res = [T.avisoGeneral];
  const leer = filas.filter((f) => hayQueLeer(f.detalle, T)).length;
  const sinNumero = filas.filter((f) => sinNumeroCompleto(f.detalle)).length;
  const sinLeer = filas.filter((f) => !f.detalle).length;
  if (sinLeer) res.push(T.erroresAviso(sinLeer));
  if (leer) res.push(T.conDudas(leer));
  if (sinNumero) res.push(T.conSinNumero(sinNumero));
  if (total !== undefined && total > filas.length) res.push(T.avisoFiltro(filas.length, total));
  if (cancelada) res.push(T.avisoCancelada);
  const fallidos = dias.filter((x) => x.estado !== 'ok' && x.estado !== 'sin_suplemento');
  if (fallidos.length) res.push(T.avisoDias(fallidos.map((x) => fechaEs(x.fecha)).join(', ')));
  if (formatoSospechoso(filas.flatMap((f) => f.detalle ?? []))) res.push(T.formatoSospechoso);
  return res;
}
