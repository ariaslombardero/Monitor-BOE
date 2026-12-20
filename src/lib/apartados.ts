// Apartados del edicto tal como los publica el BOE (ÓRGANO JUDICIAL, PROCEDIMIENTO, RESOLUCIÓN PROCESAL,
// DESTINATARIOS, INFORMACIÓN ADICIONAL), para «Ver el edicto completo» y para las exportaciones. Se parte del texto
// completo que ya devuelve la API, así que no hace falta pedir nada más al BOE.

import type { DetalleEdicto, Duda } from './boe.js';
import { deudoresDe } from './deudores.js';
import type { Textos } from './i18n.js';
import { buscarNifs } from './nif.js';

export const TITULOS_APARTADO = ['ÓRGANO JUDICIAL', 'PROCEDIMIENTO', 'RESOLUCIÓN PROCESAL', 'DESTINATARIOS', 'INFORMACIÓN ADICIONAL'] as const;
export type TituloApartado = (typeof TITULOS_APARTADO)[number];

export interface Apartado {
  titulo: TituloApartado;
  /** Una línea por dato o párrafo. «Objeto de la publicación edictal:» va unido a su valor. */
  lineas: string[];
}

/**
 * Divide el texto completo en sus apartados. Lo anterior a «EDICTO» (datos de publicación) se descarta, porque ya
 * se muestra en la tarjeta. Devuelve [] si el edicto no tiene los apartados habituales.
 */
export function apartados(textoCompleto: string): Apartado[] {
  const lineas = textoCompleto.split('\n').map((l) => l.trim());
  const inicio = lineas.indexOf('EDICTO');
  const res: Apartado[] = [];
  for (const l of lineas.slice(inicio + 1)) {
    if (!l) continue;
    const titulo = TITULOS_APARTADO.find((t) => t === l);
    if (titulo) {
      res.push({ titulo, lineas: [] });
      continue;
    }
    const actual = res[res.length - 1];
    if (!actual) continue;
    const previa = actual.lineas[actual.lineas.length - 1];
    // «Objeto de la publicación edictal:» y su valor en la línea siguiente
    if (previa?.endsWith(':') && !/:\s*\S/.test(previa)) actual.lineas[actual.lineas.length - 1] = `${previa} ${l}`;
    else actual.lineas.push(l);
  }
  return res;
}

/**
 * El edicto tiene sus apartados, pero no el de INFORMACIÓN ADICIONAL. Pasa en unos pocos: el juzgado no lo rellena o lo
 * escribe todo en DESTINATARIOS.
 */
export const sinInformacionAdicional = (a: Apartado[]) => a.length > 0 && !a.some((x) => x.titulo === 'INFORMACIÓN ADICIONAL' && x.lineas.length > 0);

type DatosInformacion = Pick<DetalleEdicto, 'deudor' | 'nif' | 'nifNoValido' | 'nifParcial' | 'informacion_adicional'> & Partial<Pick<DetalleEdicto, 'deudores' | 'apartados' | 'dudas' | 'texto_completo'>>;

const compacto = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Qué dato detectado no se lee en la información adicional, porque el edicto lo da en otro apartado. */
function fueraDeInformacion(d: DatosInformacion): { nombre: boolean; nif: boolean } {
  const info = compacto(d.informacion_adicional);
  const nifs = new Set(buscarNifs(d.informacion_adicional).map((n) => n.nif));
  const deudores = deudoresDe(d);
  return {
    nombre: deudores.some(({ nombre }) => (nombre ?? '').split(/[^\p{L}\p{N}]+/u).some((p) => p.length >= 3 && !info.includes(compacto(p)))),
    nif: deudores.some(({ nif }) => !!nif && !nifs.has(nif) && !info.includes(compacto(nif))),
  };
}

/**
 * Por qué hay que leer el edicto entero antes de usar sus datos: son dudosos, no trae información adicional o esta no da el
 * nombre o el número del deudor. Vacío si la información adicional basta.
 */
export function motivosLeer(d: DatosInformacion, T: Textos): string[] {
  const motivos = (d.dudas ?? []).map((x) => T.dudas[x]);
  // Una respuesta sin los apartados (versiones anteriores) no permite saber más
  if (d.apartados) {
    if (!d.apartados.some((a) => a.titulo === 'INFORMACIÓN ADICIONAL' && a.lineas.length > 0)) motivos.unshift(T.sinInfoTxt);
    else if (!motivos.length) {
      const fuera = fueraDeInformacion(d);
      if (fuera.nombre) motivos.push(T.infoSinNombre);
      if (fuera.nif) motivos.push(T.infoSinNif);
    }
  }
  if (d.dudas?.includes('sin_deudor')) motivos.push(T.registroPublico);
  return motivos;
}

/**
 * La información adicional para el TXT, el Excel y los informes. Si basta por sí sola, `completo` es null. Si no (el edicto
 * no la trae, no identifica al deudor o los datos son dudosos), `completo` lleva los demás apartados del edicto. Así, un
 * caso que no se haya previsto acaba también con el texto completo a la vista. El aviso con el motivo lo da avisosEdicto.
 */
export function informacionPara(d: DatosInformacion, T: Textos): { info: string; completo: string | null } {
  // Una respuesta sin los apartados (versiones anteriores) se deja como está
  if (!d.apartados) return { info: d.informacion_adicional, completo: null };
  const trae = d.apartados.some((a) => a.titulo === 'INFORMACIÓN ADICIONAL' && a.lineas.length > 0);
  if (!motivosLeer(d, T).length) return { info: d.informacion_adicional, completo: null };
  const otros = d.apartados.filter((a) => a.lineas.length > 0);
  // Si el BOE cambia su página y no se reconoce ningún apartado, todo el texto que se haya podido leer
  const texto = otros.some((a) => a.titulo !== 'EDICTO')
    ? otros.map((a) => `${a.titulo}:\n${a.titulo === 'INFORMACIÓN ADICIONAL' ? T.infoArriba : a.lineas.join('\n')}`).join('\n\n')
    : (d.texto_completo ?? d.informacion_adicional);
  return { info: trae || d.dudas?.includes('formato') ? d.informacion_adicional : T.sinInfoDebajo, completo: texto };
}

/** Lo mismo en un solo texto, para una celda o un párrafo. */
export function textoInformacion(d: DatosInformacion, T: Textos): string {
  const { info, completo } = informacionPara(d, T);
  return completo ? `${info}\n\n${T.textoCompletoTitulo}:\n${completo}` : info;
}

/**
 * Puede que el BOE haya cambiado su página: no se reconocen los apartados de bastantes edictos o falta el deudor en muchos
 * más de lo normal (en Galicia falta en menos del 1 %).
 */
export function formatoSospechoso(detalles: Array<Pick<DetalleEdicto, 'dudas'>>): boolean {
  const con = (x: Duda) => detalles.filter((d) => d.dudas?.includes(x)).length;
  return con('formato') > detalles.length * 0.1 || (detalles.length >= 5 && con('sin_deudor') > detalles.length * 0.3);
}

export type CampoSituado = 'numero' | 'fecha' | 'resolucion' | 'objeto';

interface DatosSituados {
  numero_concurso: string | null;
  fecha_auto: string | null;
  tipoResolucion: string | null;
  objetoPublicacion: string | null;
}

/**
 * Qué dato detectado publica esa línea, para poder pulsarlo en su apartado. `resto` es lo que la línea dice además del
 * dato, como el plazo en «Objeto de la publicación edictal: Notificación. Plazo: 15 días».
 */
export function datoDeLinea(titulo: string, linea: string, d: DatosSituados): { campo: CampoSituado; resto: string } | null {
  if (titulo === 'PROCEDIMIENTO') return d.numero_concurso && linea === `Número: ${d.numero_concurso}` ? { campo: 'numero', resto: '' } : null;
  if (titulo !== 'RESOLUCIÓN PROCESAL') return null;
  if (d.fecha_auto && linea === `Fecha: ${d.fecha_auto}`) return { campo: 'fecha', resto: '' };
  if (d.tipoResolucion && linea === d.tipoResolucion) return { campo: 'resolucion', resto: '' };
  const objeto = `Objeto de la publicación edictal: ${d.objetoPublicacion}`;
  if (d.objetoPublicacion && (linea === objeto || linea.startsWith(`${objeto}. `))) return { campo: 'objeto', resto: linea.slice(objeto.length + 2).trim() };
  return null;
}
