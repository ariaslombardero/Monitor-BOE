import { describe, expect, it } from 'vitest';
import { coincideFiltro, trocear, trocearLectura } from './resaltar';

describe('resaltado', () => {
  it('marca los NIF válidos y lo buscado', () => {
    const t = trocear('Dña. MARÍA PÉREZ, con DNI 11.111.111-H y domicilio en Lugo', 'maria');
    expect(t.filter((x) => x.marca).map((x) => [x.marca, x.texto])).toEqual([
      ['filtro', 'MARÍA'],
      ['nif', '11.111.111-H'],
    ]);
    expect(t.map((x) => x.texto).join('')).toBe('Dña. MARÍA PÉREZ, con DNI 11.111.111-H y domicilio en Lugo');
  });
  it('filtra sin tildes y por NIF en cualquier formato', () => {
    expect(coincideFiltro(['María Pérez'], 'perez')).toBe(true);
    expect(coincideFiltro(['DNI 11.111.111-H'], '11111111h')).toBe(true);
    expect(coincideFiltro(['Otra cosa'], 'perez')).toBe(false);
  });
  it('señala importes, plazos, el deudor y las direcciones web sin perder lo buscado', () => {
    const texto = 'ANA PROBA SOUTO debe 93.995,83 euros. Plazo de QUINCE DÍAS. Vea www.publicidadconcursal.es. O (https://sedejudicial.justicia.es/).';
    const t = trocearLectura(texto, 'concursal', ['ANA PROBA SOUTO']);
    expect(t.map((x) => x.texto).join('')).toBe(texto);
    expect(t.filter((x) => x.fuerte).map((x) => x.texto)).toEqual(['ANA PROBA SOUTO', '93.995,83 euros', 'QUINCE DÍAS']);
    expect([...new Set(t.filter((x) => x.enlace).map((x) => x.enlace))]).toEqual(['https://www.publicidadconcursal.es', 'https://sedejudicial.justicia.es/']);
    expect(t.filter((x) => x.marca === 'filtro').map((x) => x.texto)).toEqual(['concursal']);
  });
});
