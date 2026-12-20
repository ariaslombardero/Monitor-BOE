// TXT para el cruce con la base de deudores. Mismo formato que la versión 1 (generate_txt_report de
// app_boe_monitor.py), carácter a carácter: el personal de Recaudación ya lo usa así. Cambian solo los datos
// (deudor y NIF mejor detectados, NIF sin puntos ni guiones; si hay varios deudores, separados por «; »; si hay dudas, ninguno), la
// fecha del tablón en las búsquedas de varios días. A ese formato solo se le añade algo: las líneas «⚠️ AVISO:», en la cabecera y
// junto a los datos de cada edicto, y el resto del edicto si la información adicional no basta para identificar al deudor.
import { fechaEs, type DetalleEdicto, type EdictoIndice, type Fecha } from './boe.js';
import { informacionPara } from './apartados.js';
import { avisosEdicto, avisosGenerales, conPalabra, type ContextoAvisos } from './avisos.js';
import { SIN_DATO, datosParaCruce } from './deudores.js';
import { textos } from './i18n.js';

const IGUALES = '='.repeat(80);

export interface FilaTxt {
  indice: Pick<EdictoIndice, 'titulo' | 'urlHtml'> & Partial<Pick<EdictoIndice, 'revisarAmbito'>>;
  detalle: Pick<DetalleEdicto, 'deudor' | 'nif' | 'nifNoValido' | 'nifParcial' | 'numero_concurso' | 'fecha_auto' | 'informacion_adicional'> & Partial<Pick<DetalleEdicto, 'deudores' | 'apartados' | 'dudas' | 'texto_completo'>> | null;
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

export function generarTxt(filas: FilaTxt[], opciones: { extraccion: Date; desde: Fecha | null; hasta: Fecha | null; ms: number } & ContextoAvisos): string {
  // El TXT va siempre en castellano, como el original
  const T = textos('castellano');
  const avisar = (avisos: string[]) => conPalabra(avisos, T).map((a) => `⚠️ ${a}`);
  const c: string[] = [
    'REPORTE DE PROCEDIMIENTOS CONCURSALES - BOE',
    IGUALES,
    `Fecha de extracción: ${marcaHora(opciones.extraccion)}`,
    `Fecha del Tablón Edictal Único: ${fechaTablon(opciones.desde, opciones.hasta)}`,
    `Documentos: ${filas.length}`,
    `Tiempo: ${tiempoTxt(opciones.ms)}`,
    ...avisar(avisosGenerales(filas, opciones, T)),
    '',
    IGUALES,
  ];
  filas.forEach(({ indice, detalle: d }, i) => {
    const { deudor, nif } = datosParaCruce(d);
    const texto = d && informacionPara(d, T);
    c.push(`\nDOCUMENTO ${String(i + 1).padStart(3, '0')}\n${'-'.repeat(40)}`);
    c.push(`📋 Titulo: ${indice.titulo}`);
    c.push(`📋 Url: ${indice.urlHtml}`);
    c.push(`📋 Deudor: ${deudor ?? SIN_DATO}`);
    c.push(`📋 Cif dni nie: ${nif ?? SIN_DATO}`);
    c.push(`📋 Numero concurso: ${d?.numero_concurso ?? SIN_DATO}`);
    c.push(`📋 Fecha auto: ${d?.fecha_auto ?? SIN_DATO}`);
    c.push(...avisar(avisosEdicto({ indice, detalle: d }, T)));
    c.push(`\n📝 INFORMACIÓN ADICIONAL:\n${texto?.info ?? 'Información adicional no disponible'}`);
    if (texto?.completo) c.push(`\n📝 ${T.textoCompletoTitulo}:\n${texto.completo}`);
    c.push(IGUALES);
  });
  return c.join('\n');
}
