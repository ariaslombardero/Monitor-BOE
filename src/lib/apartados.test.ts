import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { apartados } from './apartados';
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
