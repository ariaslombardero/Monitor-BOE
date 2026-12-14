// Deudor, NIF y demás campos con los edictos sintéticos (siempre) y con los reales descargados (si existen).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buscarDeudor, buscarNifDeudor, leerEdicto } from './parser';
import { buscarNifs } from './nif';

const FIX = join(__dirname, '__fixtures__');
const sinteticas: Record<string, { esperado: { deudor: string; nif: string | null } }> = JSON.parse(
  readFileSync(join(FIX, 'referencias-sinteticas.json'), 'utf-8'),
);

describe('edictos sintéticos', () => {
  for (const [id, { esperado }] of Object.entries(sinteticas)) {
    it(`${id}: ${esperado.deudor}`, () => {
      const html = readFileSync(join(FIX, 'edictos', `${id}.html`), 'utf-8');
      const d = leerEdicto(html, id);
      expect(d.deudor).toBe(esperado.deudor);
      expect(d.nif).toBe(esperado.nif);
      // Resolución y objeto, copiados tal cual del edicto
      expect(d.tipoResolucion).toBe(/RESOLUCIÓN PROCESAL<\/h5>\s*<p class="parrafo">([^<]+)</.exec(html)?.[1]);
      expect(d.objetoPublicacion).toBe('Notificación');
      expect(d.numero_concurso).toMatch(/^900\d\/2026$/);
      expect(d.provincia).toMatch(/A Coruña|Lugo|Pontevedra|Ourense/);
    });
  }
  it('no toma el CIF del administrador concursal como NIF del deudor', () => {
    const d = leerEdicto(readFileSync(join(FIX, 'edictos', 'BOE-J-2026-900002.html'), 'utf-8'), 'BOE-J-2026-900002');
    expect(d.nifs).toContain('B15000003');
    expect(d.nif).not.toBe('B15000003');
  });
});

const REALES = join(__dirname, '..', '..', 'pruebas', 'reales');
const hayReales = existsSync(join(REALES, 'referencias.json'));

describe('formas de nombrar al deudor en otros juzgados (nombres inventados)', () => {
  const casos: [string, string][] = [
    ['en el que figura como concursado/a TALLERES FICTICIOS DO NORTE S.A., CIF A00000000, se ha dictado', 'TALLERES FICTICIOS DO NORTE S.A.'],
    ['Declarar en situación de concurso al deudor persona jurídica: Construcciones Inventadas SL CIF: B00000000 Domicilio', 'Construcciones Inventadas SL'],
    ['en el procedimiento Concurso ordinario 477/2026 seguido frente a D./Dª. XOAN PROBA EXEMPLO (DNI nº 00000000T) por Auto', 'XOAN PROBA EXEMPLO'],
    ['Auto de declaración de concurso art 37 bis Trlc de Maria Proba-Ficticia Souto , cuyo contenido', 'Maria Proba-Ficticia Souto'],
    ['concurso sin masa de los deudores, persona natural D. Pedro Inventado Vilar, con NIE: X0000000T y Dña. Ana', 'Pedro Inventado Vilar'],
    ['Que en el procedimiento Concurso ordinario núm. 678/2024 de D.XOAN EXEMPLO VILAR con DNI00000000T por auto', 'XOAN EXEMPLO VILAR'],
    ['Acreedores del concurso sin masa nº 1029/2026 del deudor Dª.Ana Proba Souto con D.N.I.00000000T.', 'Ana Proba Souto'],
    ['se ha declarado en concurso voluntario, que se tramitará por el procedimiento express, a D./Dña. ANA EXEMPLO PROBA, con nº de identificación', 'ANA EXEMPLO PROBA'],
    ['concurso sin masa de D. Xoan Ficticio Souto nifnº00000000T, cuyo', 'Xoan Ficticio Souto'],
  ];
  it.each(casos)('%s', (texto, deudor) => expect(buscarDeudor([texto], [])).toBe(deudor));

  it('no toma un apartado numerado como nombre', () => {
    const dest = ['1.- Abrir la fase de liquidación. 2.- Se declara disuelta la sociedad FICTICIA DO MAR S.L. y el cese'];
    expect(buscarDeudor(['', ...dest], dest)).toBe('FICTICIA DO MAR S.L.');
    expect(buscarDeudor([''], ['1.- Abrir la fase de liquidación'])).toBeNull();
  });
});

describe.skipIf(!hayReales)('edictos reales: calidad de la extracción', () => {
  it('detecta el deudor y el NIF en al menos el 95 % de los edictos', () => {
    const refs = JSON.parse(readFileSync(join(REALES, 'referencias.json'), 'utf-8')).edictos as Record<string, { texto_completo: string }>;
    let total = 0, conDeudor = 0, conNifEnTexto = 0, conNif = 0;
    for (const [id, ref] of Object.entries(refs)) {
      const d = leerEdicto(readFileSync(join(REALES, 'edictos', `${id}.html`), 'utf-8'), id);
      total++;
      if (d.deudor && d.deudor.length < 100 && !/\d{7}/.test(d.deudor)) conDeudor++;
      if (buscarNifs(ref.texto_completo).some((n) => n.valido)) {
        conNifEnTexto++;
        if (d.nif) conNif++;
      }
    }
    expect(conDeudor / total).toBeGreaterThanOrEqual(0.95);
    expect(conNif / conNifEnTexto).toBeGreaterThanOrEqual(0.95);
  });
});

describe('CIF/DNI/NIE con el control equivocado (datos inventados)', () => {
  it('lo da aparte, sin corregirlo, cuando no hay ninguno válido', () => {
    const r = buscarNifDeudor('Concursado D. Xoan Ficticio Proba dni. 11111111x. Administrador concursal Outro Exemplo, DNI 22222222J', 'Xoan Ficticio Proba');
    expect(r).toEqual({ nif: null, nifs: ['22222222J'], nifNoValido: '11111111X' });
  });
  it('prefiere el válido si lo hay', () => {
    expect(buscarNifDeudor('Xoan Ficticio Proba, DNI 11111111X, también con DNI 11111111H', 'Xoan Ficticio Proba').nifNoValido).toBeNull();
  });
});
