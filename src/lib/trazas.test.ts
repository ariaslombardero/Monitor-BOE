import { describe, expect, it } from 'vitest';
import { lineasMarcadas } from './trazas';

// Líneas como las que da pdf.js de un edicto (datos inventados)
const LINEAS = [
  'A CORUÑA. Edicto de 3 de diciembre de 2026 en procedimiento concursal número 9001/2026.',
  'PROCEDIMIENTO',
  'Concursal',
  'Número: 9001/2026',
  'RESOLUCIÓN PROCESAL',
  'Auto',
  'Fecha: 20/10/2026',
  'Objeto de la publicación edictal: Notificación',
  'DESTINATARIOS',
  'Maria Proba Exemplo con Dni. 12.345.678-Z y Acreedores',
  'concurso de Dña. MARÍA PROBA',
  'EXEMPLO, con DNI 12345678Z.',
];
const BASE = { deudores: ['MARIA PROBA EXEMPLO'], nifs: ['12345678Z'] };
const marcas = (o: Parameters<typeof lineasMarcadas>[2]) => Object.fromEntries(lineasMarcadas(LINEAS, BASE, o));

describe('marcas del PDF', () => {
  it('sin dato pulsado, marca el deudor y su CIF/DNI/NIE, también partidos entre líneas', () => {
    expect(marcas(null)).toEqual({ 9: 'base', 10: 'base', 11: 'base' });
  });
  it('marca en naranja el dato pulsado', () => {
    expect(marcas({ campo: 'numero', valor: '9001/2026' })).toMatchObject({ 0: 'objetivo', 3: 'objetivo', 9: 'base' });
    expect(marcas({ campo: 'fecha', valor: '20/10/2026' })[6]).toBe('objetivo');
    expect(marcas({ campo: 'resolucion', valor: 'Auto' })).toMatchObject({ 5: 'objetivo' });
    expect(marcas({ campo: 'resolucion', valor: 'Auto' })[0]).toBeUndefined();
    expect(marcas({ campo: 'objeto', valor: 'Notificación' })[7]).toBe('objetivo');
    expect(marcas({ campo: 'nif', valor: '12345678Z' })).toMatchObject({ 9: 'objetivo', 11: 'objetivo', 10: 'base' });
  });
  it('con dos deudores marca a los dos, y en naranja solo el pulsado', () => {
    const lineas = ['concurso de Xoán Ficticio Vilar con', 'NIE X1234567L y María Exemplo Rivas,', 'DNI: 00000000T, con domicilio', 'en A Coruña'];
    const base = { deudores: ['Xoán Ficticio Vilar', 'María Exemplo Rivas'], nifs: ['X1234567L', '00000000T'] };
    expect(Object.fromEntries(lineasMarcadas(lineas, base, null))).toEqual({ 0: 'base', 1: 'base', 2: 'base' });
    expect(Object.fromEntries(lineasMarcadas(lineas, base, { campo: 'nif', valor: '00000000T' }))).toEqual({ 0: 'base', 1: 'base', 2: 'objetivo' });
  });
  it('encuentra un CIF/DNI/NIE con la letra equivocada tal como se publicó', () => {
    expect(lineasMarcadas(['Concursado D. Xoan Ficticio dni. 11111111x'], { deudores: [], nifs: ['11111111X'] }, null).get(0)).toBe('base');
  });
});
