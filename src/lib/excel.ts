// Excel y JSON de los resultados, generados en el navegador. Llevan más campos que el TXT (provincia, órgano,
// referencia, resolución y objeto de la publicación tal como figuran en el edicto, coincidencias con la lista).
import { fechaEs, type DetalleEdicto, type EdictoIndice } from './boe.js';
import { textoInformacion } from './apartados.js';
import { avisosEdicto, avisosGenerales, conPalabra, type ContextoAvisos } from './avisos.js';
import { datosParaCruce } from './deudores.js';
import { textos } from './i18n.js';
import type { Coincidencia } from './vigilancia.js';

export interface FilaResultado {
  indice: EdictoIndice;
  detalle: DetalleEdicto | null;
  coincidencias?: Coincidencia[];
}

const COLUMNAS = [
  ['Fecha BOE', 12],
  ['Referencia', 20],
  ['Provincia', 12],
  ['Órgano', 30],
  ['Título', 50],
  ['Avisos (compruebe el edicto aunque no haya ninguno)', 46],
  ['Deudor', 36],
  ['CIF/DNI/NIE', 13],
  ['Nº concurso', 12],
  ['Fecha auto', 13],
  ['Resolución', 13],
  ['Objeto de la publicación', 18],
  ['Información adicional', 90],
  ['Coincidencia con mi lista', 24],
  ['Enlace HTML', 30],
  ['Enlace PDF', 30],
] as const;
const AVISOS = 5;
const LARGAS = [4, AVISOS, 12];

export function filasTabla(filas: FilaResultado[]): string[][] {
  const T = textos('castellano');
  return filas.map(({ indice: i, detalle: d, coincidencias: c }) => [
    fechaEs(i.fecha),
    i.id,
    i.provincia ?? d?.provincia ?? '',
    i.organo ?? '',
    i.titulo,
    conPalabra(avisosEdicto({ indice: i, detalle: d }, T), T).join('\n'),
    datosParaCruce(d).deudor ?? '',
    datosParaCruce(d).nif ?? '',
    d?.numero_concurso ?? '',
    d?.fecha_auto ?? '',
    d?.tipoResolucion ?? '',
    d?.objetoPublicacion ?? '',
    d ? textoInformacion(d, T) : '',
    c?.length ? c.map((x) => `${x.tipo === 'nombre' ? 'Nombre' : 'NIF'}: ${x.vigilado.nif ?? x.vigilado.nombre}`).join('; ') : '',
    i.urlHtml,
    i.urlPdf,
  ]);
}

export async function excelBlob(filas: FilaResultado[], contexto: ContextoAvisos = {}): Promise<Blob> {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const cabecera = COLUMNAS.map(([t]) => ({ value: t, fontWeight: 'bold' as const, backgroundColor: '#e2e8f0' }));
  const datos = filasTabla(filas).map((f) => f.map((v, i) => ({ value: v, wrap: LARGAS.includes(i), ...(i === AVISOS && v ? { backgroundColor: '#ffedd5' } : {}) })));
  const T = textos('castellano');
  const avisos = conPalabra(avisosGenerales(filas, contexto, T), T).map((a) => [{ value: a, wrap: true }]);
  return writeXlsxFile([
    { data: [cabecera, ...datos], columns: COLUMNAS.map(([, w]) => ({ width: w })), sheet: 'Edictos', stickyRowsCount: 1 },
    { data: avisos, columns: [{ width: 110 }], sheet: 'Avisos' },
  ] as never).toBlob();
}

export function jsonTexto(filas: FilaResultado[], meta: Record<string, unknown>, contexto: ContextoAvisos = {}): string {
  const T = textos('castellano');
  return JSON.stringify(
    {
      ...meta,
      avisos: avisosGenerales(filas, contexto, T),
      edictos: filas.map(({ indice, detalle, coincidencias }) => ({
        ...indice,
        avisos: avisosEdicto({ indice, detalle }, T),
        ...(detalle ? { ...detalle, texto_completo: undefined } : {}),
        coincidencias: coincidencias?.map((c) => ({ tipo: c.tipo, lista: c.vigilado.original })),
      })),
    },
    null,
    2,
  );
}
