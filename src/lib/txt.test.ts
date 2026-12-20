// Sin las líneas «⚠️ AVISO:», el TXT tiene que ser igual, carácter a carácter, al de la versión 1 con los mismos datos.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatoSospechoso } from './apartados';
import type { Duda } from './boe';
import { fechaTablon, generarTxt, nombreTxt, type FilaTxt } from './txt';

const EXTRACCION = new Date(2026, 11, 14, 9, 30, 0);
const sinAvisos = (s: string) => s.replace(/^⚠️ AVISO: .*\n/gmu, '');
const sinCr = (s: string) => s.replace(/\r\n/g, '\n');

interface RefV1 { titulo: string; url?: string; deudor: string; cif_dni_nie: string; numero_concurso: string; fecha_auto: string; informacion_adicional: string }
const SIN = '(ver texto completo del edicto)';
const fila = (r: RefV1, url: string): FilaTxt => ({
  indice: { titulo: r.titulo, urlHtml: url },
  detalle: {
    deudor: r.deudor === SIN ? null : r.deudor,
    nif: r.cif_dni_nie === SIN ? null : r.cif_dni_nie,
    nifNoValido: null,
    nifParcial: null,
    numero_concurso: r.numero_concurso === SIN ? null : r.numero_concurso,
    fecha_auto: r.fecha_auto === SIN ? null : r.fecha_auto,
    informacion_adicional: r.informacion_adicional,
  },
});

describe('TXT', () => {
  it('reproduce el TXT de la versión 1 (edictos sintéticos)', () => {
    const FIX = join(__dirname, '__fixtures__');
    const refs: Record<string, RefV1> = JSON.parse(readFileSync(join(FIX, 'referencias-sinteticas.json'), 'utf-8'));
    const filas = Object.entries(refs).map(([id, r]) => fila(r, `https://www.boe.es/diario_boe/txt.php?id=${id}`));
    const txt = generarTxt(filas, { extraccion: EXTRACCION, desde: '2026-12-11', hasta: '2026-12-11', ms: 1234 });
    expect(sinAvisos(txt)).toBe(sinCr(readFileSync(join(FIX, 'referencia-v1.txt'), 'utf-8')));
  });

  it('nombre del archivo y fecha de un rango', () => {
    expect(nombreTxt(EXTRACCION)).toBe('boe_concursal_report_20261214_093000.txt');
    expect(fechaTablon('2026-12-07', '2026-12-12')).toBe('del 07/12/2026 al 12/12/2026');
    expect(fechaTablon('2026-12-11', '2026-12-11')).toBe('11/12/2026');
  });

  it('marca el NIF tapado como parcial y pone el aviso si falta un dato', () => {
    const txt = generarTxt([{ indice: { titulo: 'T', urlHtml: 'U' }, detalle: { deudor: null, nif: null, nifNoValido: null, nifParcial: '12XXXX78Z', numero_concurso: '1/2026', fecha_auto: null, informacion_adicional: 'X' } }], { extraccion: EXTRACCION, desde: null, hasta: null, ms: 0 });
    expect(txt).toContain('📋 Deudor: (ver texto completo del edicto)');
    expect(txt).toContain('📋 Cif dni nie: 12XXXX78Z (parcial)');
  });

  it('con varios deudores los pone en el mismo campo, y los números en el mismo orden', () => {
    const deudores = [{ nombre: 'XOAN FICTICIO', nif: null, control: null }, { nombre: 'ANA PROBA', nif: '00000000T', control: 'valido' as const }];
    const txt = generarTxt([{ indice: { titulo: 'T', urlHtml: 'U' }, detalle: { deudores, deudor: 'XOAN FICTICIO', nif: null, nifNoValido: null, nifParcial: null, numero_concurso: null, fecha_auto: null, informacion_adicional: 'X' } }], { extraccion: EXTRACCION, desde: null, hasta: null, ms: 0 });
    expect(txt).toContain('📋 Deudor: XOAN FICTICIO; ANA PROBA\n📋 Cif dni nie: —; 00000000T\n');
  });

  it('mantiene el formato, deja fuera los datos dudosos y pone el texto completo si la información adicional no basta', () => {
    const base = { deudor: 'ANA PROBA', nif: '00000000T', nifNoValido: null, nifParcial: null, numero_concurso: '1/2026', fecha_auto: null, informacion_adicional: 'Concurso de Ana Próba, DNI 00.000.000-T' };
    const apartados = [{ titulo: 'ÓRGANO JUDICIAL', lineas: ['Plaza de proba', 'Provincia: Lugo'] }, { titulo: 'DESTINATARIOS', lineas: ['ANA PROBA'] }, { titulo: 'INFORMACIÓN ADICIONAL', lineas: [base.informacion_adicional] }];
    const de = (x: object) => generarTxt([{ indice: { titulo: 'T', urlHtml: 'U' }, detalle: { ...base, apartados, ...x } }], { extraccion: EXTRACCION, desde: null, hasta: null, ms: 0 });
    const LEA = '📋 Fecha auto: (ver texto completo del edicto)\n⚠️ AVISO: lea el edicto completo antes de usar estos datos.';
    const COMPLETO = '📝 TEXTO COMPLETO DEL EDICTO:';
    // Si la información adicional basta, el TXT es el mismo que sin ellos
    expect(de({})).toBe(de({ apartados: undefined }));
    expect(de({})).toContain('DOCUMENTO 001\n----------------------------------------\n📋 Titulo: T\n📋 Url: U\n📋 Deudor: ANA PROBA\n');
    expect(de({})).toContain('📋 Deudor: ANA PROBA\n📋 Cif dni nie: 00000000T\n');
    expect(de({ dudas: ['otro_deudor'] })).toContain(`📋 Deudor: ${SIN}\n📋 Cif dni nie: ${SIN}\n`);
    const deudores = [{ nombre: 'ANA PROBA', nif: '00000000T', control: 'valido' }, { nombre: 'XOAN LAGO', nif: '11111111X', control: 'no_valido' }];
    expect(de({ deudores, dudas: ['control'] })).toContain(`📋 Deudor: ANA PROBA; XOAN LAGO\n📋 Cif dni nie: 00000000T; ${SIN}\n`);
    // No trae información adicional: aviso y el resto del edicto
    const sinInfo = de({ apartados: apartados.slice(0, 2), informacion_adicional: 'lo que se leyó' });
    expect(sinInfo).toContain(`📝 INFORMACIÓN ADICIONAL:\n(El edicto no trae este apartado: lea el texto completo, debajo.)\n\n${COMPLETO}\nÓRGANO JUDICIAL:\nPlaza de proba\nProvincia: Lugo\n\nDESTINATARIOS:\nANA PROBA\n=====`);
    expect(sinInfo).toContain(`${LEA} No trae el apartado de información adicional.\n\n📝 INFORMACIÓN`);
    // La trae, pero no dice quién es el deudor o no da su número
    for (const texto of ['Auto de declaración de concurso', 'Concurso de ANA PROBA']) {
      const t = de({ informacion_adicional: texto, apartados: [...apartados.slice(0, 2), { titulo: 'INFORMACIÓN ADICIONAL', lineas: [texto] }] });
      expect(t).toContain(`📝 INFORMACIÓN ADICIONAL:\n${texto}\n\n${COMPLETO}\n`);
      expect(t).toContain(`${LEA} La información adicional no da ${texto.includes('ANA') ? 'el CIF/DNI/NIE' : 'el nombre del deudor'}`);
      expect(t).toContain('INFORMACIÓN ADICIONAL:\n(es la que figura arriba)');
      expect(t).toContain('📋 Deudor: ANA PROBA\n');
    }
    // Con dudas, siempre, para que «ver texto completo del edicto» lo tenga debajo
    expect(de({ dudas: ['otro_deudor'] })).toContain(`${LEA} Puede haber más de un deudor`);
    expect(de({ deudor: null, nif: null, dudas: ['sin_deudor'] })).toContain('consulte el Registro Público Concursal');
    // El BOE cambia su página y no se reconoce ningún apartado: todo lo que se haya leído
    const raro = de({ apartados: [{ titulo: 'EDICTO', lineas: ['Referencia'] }], dudas: ['formato'], texto_completo: 'TODO LO LEÍDO' });
    expect(raro).toContain('TEXTO COMPLETO DEL EDICTO:\nTODO LO LEÍDO\n');
  });

  it('avisa del CIF/DNI/NIE publicado con el control equivocado', () => {
    const fila = (nifNoValido: string) => ({ indice: { titulo: 'T', urlHtml: 'U' }, detalle: { deudor: null, nif: null, nifNoValido, nifParcial: null, numero_concurso: null, fecha_auto: null, informacion_adicional: 'X' } });
    const txt = generarTxt([fila('11111111X'), fila('B36000025')], { extraccion: EXTRACCION, desde: null, hasta: null, ms: 0 });
    expect(txt).toContain('📋 Cif dni nie: 11111111X (letra de control no válida)');
    expect(txt).toContain('📋 Cif dni nie: B36000025 (carácter de control no válido)');
    expect(txt).toContain('Fecha del Tablón Edictal Único: No disponible');
  });
});

const REALES = join(__dirname, '..', '..', 'pruebas', 'reales');
const hayReales = existsSync(join(REALES, 'txt'));

describe.skipIf(!hayReales)('TXT con edictos reales', () => {
  const refs = hayReales ? JSON.parse(readFileSync(join(REALES, 'referencias.json'), 'utf-8')) : { indices: {}, edictos: {} };
  for (const f of hayReales ? readdirSync(join(REALES, 'txt')) : []) {
    it(f, () => {
      const fecha = f.slice(0, 10);
      const filas = (refs.indices[fecha].galicia as { titulo: string; url: string }[])
        .filter((d) => refs.edictos[d.url.split('id=')[1]])
        .map((d) => fila({ ...refs.edictos[d.url.split('id=')[1]], titulo: d.titulo }, d.url));
      const txt = generarTxt(filas, { extraccion: EXTRACCION, desde: fecha, hasta: fecha, ms: 1234 });
      expect(sinAvisos(txt)).toBe(sinCr(readFileSync(join(REALES, 'txt', f), 'utf-8')));
    });
  }
});

describe('alarma por si el BOE cambia su página', () => {
  const de = (n: number, dudas: Duda[]) => Array.from({ length: n }, () => ({ dudas }));
  it('salta si no se reconocen los apartados o falta el deudor en muchos', () => {
    expect(formatoSospechoso(de(15, ['formato']))).toBe(true);
    expect(formatoSospechoso([...de(5, ['sin_deudor']), ...de(10, [])])).toBe(true);
  });
  it('no salta con lo normal ni con una búsqueda vacía', () => {
    expect(formatoSospechoso([])).toBe(false);
    expect(formatoSospechoso(de(1, ['sin_deudor']))).toBe(false);
    expect(formatoSospechoso([...de(2, ['sin_deudor']), ...de(3, ['control']), ...de(13, [])])).toBe(false);
  });
});
