import { describe, expect, it } from 'vitest';
import { numerosDePagina, paginar } from './paginar';

describe('páginas de resultados', () => {
  it('reparte todos los edictos sin repetir ni saltarse ninguno', () => {
    const vistos: number[] = [];
    for (let p = 1; p <= paginar(483, 1).paginas; p++) {
      const { desde, hasta } = paginar(483, p);
      for (let i = desde; i <= hasta; i++) vistos.push(i);
    }
    expect(vistos).toEqual(Array.from({ length: 483 }, (_, i) => i + 1));
  });
  it('20 caben en una página y 21 ya son dos', () => {
    expect(paginar(20, 1).paginas).toBe(1);
    expect(paginar(21, 2)).toEqual({ actual: 2, paginas: 2, desde: 21, hasta: 21 });
  });
  it('si al filtrar la página deja de existir, se queda en la última', () => {
    expect(paginar(25, 9)).toEqual({ actual: 2, paginas: 2, desde: 21, hasta: 25 });
    expect(paginar(0, 3)).toEqual({ actual: 1, paginas: 1, desde: 0, hasta: 0 });
  });
  it('con pocas páginas se ven todos los números', () => {
    expect(numerosDePagina(3, 4)).toEqual([1, 2, 3, 4]);
    expect(numerosDePagina(7, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
  it('con muchas, la primera, la última, la actual y sus vecinas', () => {
    expect(numerosDePagina(1, 24)).toEqual([1, 2, 3, 4, 5, null, 24]);
    expect(numerosDePagina(5, 24)).toEqual([1, null, 4, 5, 6, null, 24]);
    expect(numerosDePagina(24, 24)).toEqual([1, null, 20, 21, 22, 23, 24]);
    expect(numerosDePagina(5, 24, 0)).toEqual([1, null, 5, null, 24]);
  });
  it('siempre los mismos huecos, en orden, y los puntos nunca tapan una sola página', () => {
    for (const vecinas of [0, 1])
      for (let total = 1; total <= 30; total++)
        for (let p = 1; p <= total; p++) {
          const n = numerosDePagina(p, total, vecinas);
          expect(n.length).toBe(Math.min(total, 5 + 2 * vecinas));
          expect(n).toEqual(expect.arrayContaining([1, p, total]));
          n.forEach((x, i) => x === null ? expect(n[i + 1]! - n[i - 1]!).toBeGreaterThan(2) : i && n[i - 1] !== null && expect(x).toBe(n[i - 1]! + 1));
        }
  });
});
