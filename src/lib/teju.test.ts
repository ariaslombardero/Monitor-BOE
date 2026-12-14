import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { enAmbito, filtrar, leerIndice } from './teju';

const FIX = join(__dirname, '__fixtures__', 'indices');
const leer = (f: string) => readFileSync(join(FIX, f), 'utf-8');

describe('índice del Tablón Edictal', () => {
  const dia = leerIndice(leer('2026-12-11.html'), '2026-12-11');

  it('lee el número del boletín y solo los edictos concursales', () => {
    expect(dia.estado).toBe('ok');
    expect(dia.numeroBoe).toBe('307');
    expect(dia.edictos.length).toBe(339);
    expect(dia.edictos.every((e) => /procedimiento\s+concursal/i.test(e.titulo))).toBe(true);
  });

  it('toma provincia, órgano, enlaces y tamaño del PDF', () => {
    const e = dia.edictos.find((x) => x.id === 'BOE-J-2026-723370')!;
    expect(e.provincia).toBe('A Coruña');
    expect(e.organo).toMatch(/Sección de lo Mercantil/);
    expect(e.seccion).toMatch(/^A\./);
    expect(e.urlHtml).toBe('https://www.boe.es/diario_boe/txt.php?id=BOE-J-2026-723370');
    expect(e.urlPdf).toBe('https://www.boe.es/boe_j/dias/2026/12/11/edi.php?id=BOE-J-2026-723370');
    expect(e.pdfInfo).toMatch(/págs?\. - \d+ KB/);
  });

  it('Galicia: los 13 edictos del 11/12, ninguno de fuera', () => {
    const gal = filtrar(dia.edictos, 'galicia');
    expect(gal.length).toBe(13);
    expect(gal.every((e) => ['A Coruña', 'Lugo', 'Ourense', 'Pontevedra'].includes(e.provincia ?? ''))).toBe(true);
  });

  it('Galicia: entra el edicto de O Porriño del 21/09, que la versión 1 perdía', () => {
    const sep = leerIndice(leer('2026-09-21.html'), '2026-09-21');
    const porrino = sep.edictos.find((e) => e.titulo.startsWith('O PORRIÑO'))!;
    expect(porrino.provincia).toBe('Pontevedra');
    expect(enAmbito(porrino, 'galicia')).toBe(true);
    expect(porrino.revisarAmbito).toBe(false);
    expect(filtrar(sep.edictos, "galicia").length).toBe(15); // los 14 de la versión 1 más O Porriño
  });

  it('las tres formas de A Coruña y Vigo entran; Lugo se filtra solo', () => {
    const base = { id: 'BOE-J-2026-1', fecha: '2026-12-11', seccion: null, organo: null, urlHtml: '', urlPdf: '', pdfInfo: null, revisarAmbito: false };
    for (const t of ['A CORUÑA. Edicto', 'CORUÑA, A. Edicto', 'CORUÑA (A). Edicto', 'VIGO. Edicto']) {
      const sinEncabezado = { ...base, titulo: t, provincia: null, gallega: true };
      expect(enAmbito(sinEncabezado, 'galicia')).toBe(true);
    }
    const lugo = { ...base, titulo: 'LUGO. Edicto', provincia: 'Lugo', gallega: true };
    const coruna = { ...base, titulo: 'A CORUÑA. Edicto', provincia: 'A Coruña', gallega: true };
    expect(filtrar([lugo, coruna], 'lugo')).toEqual([lugo]);
  });

  it('sin encabezado de provincia usa el campo «Provincia:» del edicto', () => {
    const e = { id: 'BOE-J-2026-1', fecha: '2026-12-11', titulo: 'SALA DE LO CIVIL. Edicto', seccion: null, organo: null, provincia: null, gallega: false, revisarAmbito: false, urlHtml: '', urlPdf: '', pdfInfo: null };
    expect(enAmbito(e, 'galicia')).toBe(false);
    expect(enAmbito(e, 'galicia', 'Ourense')).toBe(true);
    expect(enAmbito(e, 'lugo', 'Lugo')).toBe(true);
  });

  it('distingue los días de más de 4 meses y las páginas desconocidas', () => {
    expect(leerIndice(leer('fuera-de-plazo.html'), '2026-07-10').estado).toBe('fuera_de_plazo');
    expect(leerIndice('<html><body><p>Mantenimiento</p></body></html>', '2026-12-11').estado).toBe('formato_desconocido');
  });
});

const REALES = join(__dirname, '..', '..', 'pruebas', 'reales');
const hayReales = existsSync(join(REALES, 'referencias.json'));

describe.skipIf(!hayReales)('paridad con la versión 1: índices reales', () => {
  const refs = hayReales ? JSON.parse(readFileSync(join(REALES, 'referencias.json'), 'utf-8')).indices : {};
  for (const [fecha, ref] of Object.entries<{ all: { titulo: string; url: string }[]; galicia: { titulo: string; url: string }[] }>(refs)) {
    it(`${fecha}: mismos edictos concursales y Galicia sin perder ninguno`, () => {
      const dia = leerIndice(readFileSync(join(REALES, 'indices', `${fecha}.html`), 'utf-8'), fecha);
      expect(dia.edictos.map((e) => e.urlHtml)).toEqual(ref.all.map((d) => d.url));
      expect(dia.edictos.map((e) => e.titulo)).toEqual(ref.all.map((d) => d.titulo));
      const gal = filtrar(dia.edictos, 'galicia').map((e) => e.urlHtml);
      for (const d of ref.galicia) expect(gal).toContain(d.url);
    });
  }
});
