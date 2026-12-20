import { describe, expect, it } from 'vitest';
import type { EdictoIndice, EstadoDia, Fecha, IndiceDia } from './boe';
import { leerHastaConEdictos, ultimaSinFallos } from './busqueda';

const edicto = (fecha: Fecha, provincia: string | null): EdictoIndice => ({
  id: `BOE-J-2026-${provincia}`, fecha, titulo: 'CIUDAD. Edicto de prueba', seccion: null, organo: null, provincia,
  gallega: provincia === 'Lugo' || provincia === 'Ourense', revisarAmbito: false, urlHtml: '', urlPdf: '', pdfInfo: null,
});

/** Tablón simulado: de cada día, las provincias con edictos o un estado. Lo que no está, sin suplemento. */
function tablon(ultimo: Fecha, dias: Record<Fecha, (string | null)[] | EstadoDia>) {
  const pedidos: Fecha[] = [];
  const leer = async (f: Fecha | 'ultimo'): Promise<IndiceDia> => {
    const fecha = f === 'ultimo' ? ultimo : f;
    pedidos.push(fecha);
    const d = dias[fecha] ?? 'sin_suplemento';
    return typeof d === 'string' ? { fecha, estado: d, numeroBoe: null, edictos: [] } : { fecha, estado: 'ok', numeroBoe: '1', edictos: d.map((p) => edicto(fecha, p)) };
  };
  return { leer, pedidos };
}
const fechas = (d: IndiceDia[]) => d.map((x) => x.fecha);

describe('«Desde mi última consulta»', () => {
  const de = (...estados: EstadoDia[]) => estados.map((estado, i) => ({ fecha: `2026-12-1${i}`, estado }));
  it('no da por visto un día que no se pudo leer, aunque los siguientes sí', () => {
    expect(ultimaSinFallos(de('ok', 'sin_suplemento', 'ok'))).toBe('2026-12-12');
    expect(ultimaSinFallos(de('ok', 'error', 'ok'))).toBe('2026-12-10');
    expect(ultimaSinFallos(de('formato_desconocido', 'ok'))).toBe(null);
    expect(ultimaSinFallos([...de('ok'), undefined])).toBe('2026-12-10');
  });
});

describe('«Último publicado»', () => {
  it('si el último suplemento tiene edictos del ámbito, solo lee ese', async () => {
    const t = tablon('2026-12-18', { '2026-12-18': ['Madrid', 'Lugo'] });
    expect(fechas(await leerHastaConEdictos(t.leer, 'galicia', '2026-08-19'))).toEqual(['2026-12-18']);
    expect(t.pedidos).toEqual(['2026-12-18']);
  });

  it('un sábado sin edictos gallegos, retrocede al viernes', async () => {
    const t = tablon('2026-12-19', { '2026-12-19': ['Madrid'], '2026-12-18': ['Madrid', 'Ourense'], '2026-12-17': ['Lugo'] });
    expect(fechas(await leerHastaConEdictos(t.leer, 'galicia', '2026-08-19'))).toEqual(['2026-12-18', '2026-12-19']);
    expect(t.pedidos).toEqual(['2026-12-19', '2026-12-18']);
  });

  it('para en el primer día con edictos del ámbito elegido, aunque haya festivos en medio', async () => {
    const t = tablon('2026-12-19', { '2026-12-19': ['Madrid'], '2026-12-18': ['Ourense'], '2026-12-15': ['Lugo'], '2026-12-14': ['Lugo'] });
    expect(fechas(await leerHastaConEdictos(t.leer, 'lugo', '2026-08-19'))).toEqual(['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19']);
    expect(fechas(await leerHastaConEdictos(t.leer, 'espana', '2026-08-19'))).toEqual(['2026-12-19']);
  });

  it('se para en un día que no se puede leer: no lo salta', async () => {
    const t = tablon('2026-12-19', { '2026-12-19': ['Madrid'], '2026-12-18': 'error', '2026-12-17': ['Lugo'] });
    const dias = await leerHastaConEdictos(t.leer, 'galicia', '2026-08-19');
    expect(fechas(dias)).toEqual(['2026-12-18', '2026-12-19']);
    expect(dias[0].estado).toBe('error');
  });

  it('no pasa del primer día libremente accesible ni de un mes', async () => {
    const t = tablon('2026-12-19', {});
    expect(fechas(await leerHastaConEdictos(t.leer, 'galicia', '2026-12-16'))[0]).toBe('2026-12-16');
    expect((await leerHastaConEdictos(t.leer, 'galicia', '2026-08-19')).length).toBeLessThanOrEqual(33);
  });
});
