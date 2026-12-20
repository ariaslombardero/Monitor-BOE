// Marca común del Word y el PDF: colores de MencIA, logotipo y textos de la banda y el pie.
import { VERSION } from './version.js';

export const ROJO_OSCURO = '820F21'; // rojo oscuro de MencIA
export const ROJO = 'B8102A'; // rojo de MencIA
export const OSCURO = '0F172A';
export const GRIS = '64748B';
export const ROSA_SUAVE = 'F5CDD2'; // texto secundario sobre la banda roja

/** Etiqueta de las filas de aviso de las tablas, igual en los dos idiomas, y su fondo naranja claro. */
export const FILA_AVISO = 'Aviso';
export const FONDO_AVISO = 'FFEDD5';
export const TEXTO_AVISO = '7C2D12';

export interface Logo {
  bytes: Uint8Array;
  /** Alto / ancho. */
  proporcion: number;
}

/** Logotipo de la cabecera: el SVG de /public convertido a PNG con el canvas del navegador. Fuera del navegador, null. */
export async function logoMencia(ancho = 1400): Promise<Logo | null> {
  try {
    if (typeof Image === 'undefined' || typeof document === 'undefined') return null;
    const img = new Image();
    img.src = '/images/mencia-rojo.svg';
    await img.decode();
    const proporcion = img.naturalHeight / img.naturalWidth;
    const lienzo = document.createElement('canvas');
    lienzo.width = ancho;
    lienzo.height = Math.round(ancho * proporcion);
    lienzo.getContext('2d')!.drawImage(img, 0, 0, lienzo.width, lienzo.height);
    const blob = await new Promise<Blob | null>((r) => lienzo.toBlob(r, 'image/png'));
    if (!blob) return null;
    return { bytes: new Uint8Array(await blob.arrayBuffer()), proporcion };
  } catch {
    // Sin logotipo el documento sale igual, con «MencIA» escrito
    return null;
  }
}

export type IdiomaDoc = 'castellano' | 'gallego';

/** Textos de la banda y del pie del informe de una búsqueda. */
export const textosDocumento = (idioma: IdiomaDoc | undefined, titulo?: string, subtitulo?: string) => {
  const gl = idioma === 'gallego';
  const fecha = new Date().toLocaleDateString(gl ? 'gl-ES' : 'es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  return {
    gl,
    titulo: titulo?.trim() || (gl ? 'Edictos concursais' : 'Edictos concursales'),
    aplicacion: gl ? 'MONITOR DE EDICTOS CONCURSAIS DO BOE' : 'MONITOR DE EDICTOS CONCURSALES DEL BOE',
    pieBanda: `${subtitulo ?? (gl ? 'Informe da busca' : 'Informe de la búsqueda')}  ·  ${fecha}`,
    piePagina: gl ? `Monitor de edictos concursais do BOE · Versión ${VERSION} · MencIA · Páxina` : `Monitor de edictos concursales del BOE · Versión ${VERSION} · MencIA · Página`,
  };
};
