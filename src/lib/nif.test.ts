import { describe, expect, it } from 'vitest';
import { buscarNifs, claveNif, esCifValido, esDniValido, esNifValido, normalizarNif } from './nif';

describe('NIF, NIE y CIF', () => {
  it('valida la letra del DNI y del NIE', () => {
    expect(esDniValido('12345678Z')).toBe(true);
    expect(esDniValido('12345678A')).toBe(false);
    expect(esDniValido('X1234567L')).toBe(true);
    expect(esDniValido('Y1000001K')).toBe(true);
    expect(esDniValido('Z1000002J')).toBe(true);
  });
  it('valida el control del CIF, con número o con letra', () => {
    expect(esCifValido('B36000024')).toBe(true);
    expect(esCifValido('B36000025')).toBe(false);
    expect(esCifValido('A15000045')).toBe(true);
    expect(esNifValido('B27000017')).toBe(true);
  });
  it('normaliza puntos, guiones y espacios', () => {
    expect(normalizarNif('11.111.111-h')).toBe('11111111H');
    expect(claveNif('B-36.000.024')).toBe('B36000024');
    expect(claveNif('1234567-L')).toBe('01234567L');
  });
  it('encuentra los NIF como los escriben los juzgados', () => {
    const t = 'Dni. 11.111.111-H y Acreedores; CIF B-36.000.024, NIE X-1234567-L, DNI 22222222j. Código postal 27002 Lugo';
    const r = buscarNifs(t.toUpperCase());
    expect(r.filter((n) => n.valido).map((n) => n.nif)).toEqual(['11111111H', 'B36000024', 'X1234567L', '22222222J']);
  });
  it('no confunde códigos postales, teléfonos ni NIG con NIF', () => {
    const r = buscarNifs('Teléfono: 981185000. NIG: 1503047120260001672. 27002 LUGO. Procedimiento 0000665/2026');
    expect(r.filter((n) => n.valido)).toEqual([]);
  });
});
