// TXT para el cruce con la base de deudores. Mismo formato que la versión 1 (generate_txt_report de
// app_boe_monitor.py), carácter a carácter: el personal de Recaudación ya lo usa así. Cambian solo los datos
// (deudor y NIF mejor detectados, NIF sin puntos ni guiones) y la fecha del tablón en las búsquedas de varios días.
import { fechaEs, type DetalleEdicto, type EdictoIndice, type Fecha } from './boe.js';
import { avisoNoValido } from './nif.js';

export const SIN_DATO = '(ver texto completo del edicto)';
const IGUALES = '='.repeat(80);

export interface FilaTxt {
  indice: Pick<EdictoIndice, 'titulo' | 'urlHtml'>;
  detalle: Pick<DetalleEdicto, 'deudor' | 'nif' | 'nifNoValido' | 'nifParcial' | 'numero_concurso' | 'fecha_auto' | 'informacion_adicional'> | null;
}

const dos = (n: number) => String(n).padStart(2, '0');
/** 14/12/2026 09:30:00 */
export const marcaHora = (d: Date) => `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()} ${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`;
/** boe_concursal_report_20261214_093000.txt */
export const nombreTxt = (d: Date) =>
  `boe_concursal_report_${d.getFullYear()}${dos(d.getMonth() + 1)}${dos(d.getDate())}_${dos(d.getHours())}${dos(d.getMinutes())}${dos(d.getSeconds())}.txt`;

/** «11/12/2026» o, si la búsqueda abarca varios días, «del 07/12/2026 al 12/12/2026». */
export function fechaTablon(desde: Fecha | null, hasta: Fecha | null): string {
  if (!desde) return 'No disponible';
  if (!hasta || hasta === desde) return fechaEs(desde);
  return `del ${fechaEs(desde)} al ${fechaEs(hasta)}`;
}

/** «1.23 segundos», como la versión 1. */
export const tiempoTxt = (ms: number) => `${(ms / 1000).toFixed(2)} segundos`;

/** CIF/DNI/NIE tal como va al TXT y al Excel: válido, con el control equivocado (avisado) o tapado por el juzgado. */
export function textoNif(d: Pick<DetalleEdicto, 'nif' | 'nifNoValido' | 'nifParcial'> | null): string | null {
  if (d?.nif) return d.nif;
  if (d?.nifNoValido) return avisoNoValido(d.nifNoValido);
  return d?.nifParcial ? `${d.nifParcial} (parcial)` : null;
}

export function generarTxt(filas: FilaTxt[], opciones: { extraccion: Date; desde: Fecha | null; hasta: Fecha | null; ms: number }): string {
  const c: string[] = [
    'REPORTE DE PROCEDIMIENTOS CONCURSALES - BOE',
    IGUALES,
    `Fecha de extracción: ${marcaHora(opciones.extraccion)}`,
    `Fecha del Tablón Edictal Único: ${fechaTablon(opciones.desde, opciones.hasta)}`,
    `Documentos: ${filas.length}`,
    `Tiempo: ${tiempoTxt(opciones.ms)}\n`,
    IGUALES,
  ];
  filas.forEach(({ indice, detalle: d }, i) => {
    const nif = textoNif(d);
    c.push(`\nDOCUMENTO ${String(i + 1).padStart(3, '0')}\n${'-'.repeat(40)}`);
    c.push(`📋 Titulo: ${indice.titulo}`);
    c.push(`📋 Url: ${indice.urlHtml}`);
    c.push(`📋 Deudor: ${d?.deudor ?? SIN_DATO}`);
    c.push(`📋 Cif dni nie: ${nif ?? SIN_DATO}`);
    c.push(`📋 Numero concurso: ${d?.numero_concurso ?? SIN_DATO}`);
    c.push(`📋 Fecha auto: ${d?.fecha_auto ?? SIN_DATO}`);
    c.push(`\n📝 INFORMACIÓN ADICIONAL:\n${d?.informacion_adicional ?? 'Información adicional no disponible'}`);
    c.push(IGUALES);
  });
  return c.join('\n');
}
