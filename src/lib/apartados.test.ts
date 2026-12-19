import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { apartados, datoDeLinea, sinInformacionAdicional } from './apartados';
import { leerEdicto } from './parser';

const DIR = join(__dirname, '__fixtures__', 'edictos');

describe('apartados del edicto', () => {
  it('separa los apartados de los edictos sintéticos y une «Objeto…» con su valor', () => {
    for (const f of readdirSync(DIR)) {
      const d = leerEdicto(readFileSync(join(DIR, f), 'utf-8'), f.replace('.html', ''));
      const a = apartados(d.texto_completo);
      expect(a.map((x) => x.titulo).slice(0, 3)).toEqual(['ÓRGANO JUDICIAL', 'PROCEDIMIENTO', 'RESOLUCIÓN PROCESAL']);
      const res = a.find((x) => x.titulo === 'RESOLUCIÓN PROCESAL')!;
      expect(res.lineas.some((l) => /^Objeto de la publicación edictal: \S/.test(l))).toBe(true);
      // Nada de la cabecera de publicación
      expect(a.flatMap((x) => x.lineas).some((l) => /^Publicado en/.test(l))).toBe(false);
    }
  });
  it('devuelve vacío si no hay apartados', () => {
    expect(apartados('Un texto cualquiera\nsin apartados')).toEqual([]);
  });
});

describe('datos en su apartado', () => {
  const d = { numero_concurso: '9001/2026', fecha_auto: '03/12/2026', tipoResolucion: 'Auto', objetoPublicacion: 'Notificación' };
  it('reconoce cada dato en la línea que lo publica', () => {
    expect(datoDeLinea('PROCEDIMIENTO', 'Número: 9001/2026', d)).toEqual({ campo: 'numero', resto: '' });
    expect(datoDeLinea('RESOLUCIÓN PROCESAL', 'Auto', d)).toEqual({ campo: 'resolucion', resto: '' });
    expect(datoDeLinea('RESOLUCIÓN PROCESAL', 'Fecha: 03/12/2026', d)).toEqual({ campo: 'fecha', resto: '' });
    expect(datoDeLinea('RESOLUCIÓN PROCESAL', 'Objeto de la publicación edictal: Notificación', d)).toEqual({ campo: 'objeto', resto: '' });
  });
  it('conserva el plazo que acompaña al objeto', () => {
    expect(datoDeLinea('RESOLUCIÓN PROCESAL', 'Objeto de la publicación edictal: Notificación. Plazo: 15 días', d)).toEqual({ campo: 'objeto', resto: 'Plazo: 15 días' });
  });
  it('no confunde otros datos ni otros apartados', () => {
    expect(datoDeLinea('PROCEDIMIENTO', 'Número: 9002/2026', d)).toBeNull();
    expect(datoDeLinea('ÓRGANO JUDICIAL', 'Auto', d)).toBeNull();
    expect(datoDeLinea('RESOLUCIÓN PROCESAL', 'Fecha: 03/12/2026', { ...d, fecha_auto: null })).toBeNull();
  });
});

describe('edictos sin información adicional', () => {
  const edicto = 'EDICTO\nÓRGANO JUDICIAL\nPLAZA Nº 1\nDESTINATARIOS\nInteresados';
  it('distingue si el edicto trae el apartado', () => {
    expect(sinInformacionAdicional(apartados(edicto))).toBe(true);
    expect(sinInformacionAdicional(apartados(`${edicto}\nINFORMACIÓN ADICIONAL`))).toBe(true);
    expect(sinInformacionAdicional(apartados(`${edicto}\nINFORMACIÓN ADICIONAL\nSe declara el concurso`))).toBe(false);
  });
  it('no lo afirma de un texto sin apartados', () => {
    expect(sinInformacionAdicional(apartados('Un texto cualquiera'))).toBe(false);
  });
});
