// Excel y JSON de los resultados, generados en el navegador. Llevan más campos que el TXT (provincia, órgano,
// referencia, resolución y objeto de la publicación tal como figuran en el edicto, coincidencias con la lista).
import { fechaEs, type DetalleEdicto, type EdictoIndice } from './boe.js';
import { textoDeudor, textoNif } from './deudores.js';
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

export function filasTabla(filas: FilaResultado[]): string[][] {
  return filas.map(({ indice: i, detalle: d, coincidencias: c }) => [
    fechaEs(i.fecha),
    i.id,
    i.provincia ?? d?.provincia ?? '',
    i.organo ?? '',
    i.titulo,
    textoDeudor(d) ?? '',
    textoNif(d) ?? '',
    d?.numero_concurso ?? '',
    d?.fecha_auto ?? '',
    d?.tipoResolucion ?? '',
    d?.objetoPublicacion ?? '',
    d?.informacion_adicional ?? '',
    c?.length ? c.map((x) => `${x.tipo === 'nombre' ? 'Nombre' : 'NIF'}: ${x.vigilado.nif ?? x.vigilado.nombre}`).join('; ') : '',
    i.urlHtml,
    i.urlPdf,
  ]);
}

export async function excelBlob(filas: FilaResultado[]): Promise<Blob> {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const cabecera = COLUMNAS.map(([t]) => ({ value: t, fontWeight: 'bold' as const, backgroundColor: '#e2e8f0' }));
  const datos = filasTabla(filas).map((f) => f.map((v, i) => ({ value: v, wrap: i === 11 || i === 4 })));
  return writeXlsxFile([cabecera, ...datos], { columns: COLUMNAS.map(([, w]) => ({ width: w })), sheet: 'Edictos', stickyRowsCount: 1 } as never).toBlob();
}

export function jsonTexto(filas: FilaResultado[], meta: Record<string, unknown>): string {
  return JSON.stringify(
    {
      ...meta,
      edictos: filas.map(({ indice, detalle, coincidencias }) => ({
        ...indice,
        ...(detalle ? { ...detalle, texto_completo: undefined } : {}),
        coincidencias: coincidencias?.map((c) => ({ tipo: c.tipo, lista: c.vigilado.original })),
      })),
    },
    null,
    2,
  );
}
