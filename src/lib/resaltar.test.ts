import { describe, expect, it } from 'vitest';
import { coincideFiltro, trocear } from './resaltar';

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
});
