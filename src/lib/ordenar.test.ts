import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ordenar, textoDeBloques } from './ordenar';
import { leerEdicto } from './parser';

/** Solo letras y cifras: lo único que puede desaparecer son guiones de lista y espacios. */
const palabras = (s: string) => s.replace(/[^\p{L}\p{N}€]/gu, '');
const intacto = (t: string) => expect(palabras(textoDeBloques(ordenar(t)))).toBe(palabras(t));

const CONCLUSION =
  'ACUERDO: I.- Declarar la CONCLUSIÓN DEL CONCURSO de la deudora Dª. ANA PROBA SOUTO, con NIF 12345678-Z. II.- Conceder la EXONERACIÓN de las siguientes deudas: - BANCO EXEMPLO, S.A. 14.344,06 € - FINANCIERA DE PRUEBA, S.L. 1.185,52 € III.- Contra el presente auto no cabe recurso alguno.\nLUGO, 3 de diciembre de 2026.- El/La Letrado/a de la Administración de Justicia, NOMBRE DE EJEMPLO';
const DECLARACION =
  'En cumplimiento de lo dispuesto en el artículo 35 del texto refundido de la\nLey Concursal, aprobado por Real Decreto Legislativo 1/2020,\nANUNCIA\n1.º- Que se ha declarado en concurso a la deudora:\nTALLERES EXEMPLO DO MIÑO, S.L.\nNIF: B27000009\nDomicilio: Ourense\n2.º- Que el pasivo asciende a 93.995,83 euros.';

describe('ordenar la información adicional', () => {
  it('separa los puntos, los importes y la firma', () => {
    const b = ordenar(CONCLUSION);
    expect(b.map((x) => x.tipo)).toEqual(['parrafo', 'punto', 'punto', 'punto', 'firma']);
    const segundo = b[2];
    if (segundo.tipo !== 'punto') throw new Error('se esperaba un punto');
    expect(segundo.numero).toBe('II.');
    expect(segundo.bloques[1]).toEqual({ tipo: 'importes', filas: [['BANCO EXEMPLO, S.A.', '14.344,06 €'], ['FINANCIERA DE PRUEBA, S.L.', '1.185,52 €']] });
    intacto(CONCLUSION);
  });
  it('une las líneas cortadas y reconoce «Etiqueta: valor»', () => {
    const b = ordenar(DECLARACION);
    expect(b[0]).toEqual({ tipo: 'parrafo', texto: expect.stringContaining('refundido de la Ley Concursal') });
    const primero = b.find((x) => x.tipo === 'punto');
    if (primero?.tipo !== 'punto') throw new Error('se esperaba un punto');
    expect(primero.numero).toBe('1.º');
    expect(primero.bloques.at(-1)).toEqual({ tipo: 'datos', pares: [['NIF', 'B27000009'], ['Domicilio', 'Ourense']] });
    intacto(DECLARACION);
  });
  it('separa los puntos aunque el juzgado empiece a numerar en el 2, sin inventar el 1', () => {
    const t = 'Declarar en CONCURSO SIN MASA a Ana Proba Souto. 2.- Considerar el concurso VOLUNTARIO, 3.- El informe versará sobre los siguientes extremos: 1.º Si existen actos perjudiciales. 2.º Si existen indicios de culpa. La retribución la pagará el acreedor. 4.- Contra esta resolución cabe recurso.';
    const b = ordenar(t);
    expect(b.map((x) => x.tipo === 'punto' && x.numero)).toEqual(['', '2.', '3.', '4.']);
    const tercero = b[2];
    if (tercero.tipo !== 'punto') throw new Error('se esperaba un punto');
    // La lista interior, y lo que sigue fuera de ella
    expect(tercero.bloques.map((x) => (x.tipo === 'punto' ? x.numero : x.tipo))).toEqual(['parrafo', '1.º', '2.º', 'parrafo']);
    intacto(t);
  });
  it('separa el «2.-» aunque sea el único punto numerado', () => {
    const t = 'Se decreta la conclusión del concurso, con los efectos legales inherentes. 2.- Que debo acordar la exoneración.';
    expect(ordenar(t).map((x) => x.tipo === 'punto' && x.numero)).toEqual(['', '2.']);
    intacto(t);
  });
  it.each([
    ['Primero.- Declarar el concurso. Segundo.- Abrir la liquidación.', ['Primero.', 'Segundo.']],
    ['1) Declarar el concurso. 2) Abrir la liquidación.', ['1)', '2)']],
    ['1º Declarar el concurso. 2º Abrir la liquidación.', ['1º', '2º']],
    ['I. Declarar el concurso. II. Abrir la liquidación.', ['I.', 'II.']],
  ])('reconoce otras maneras de numerar: %s', (t, numeros) => {
    expect(ordenar(t).map((x) => x.tipo === 'punto' && x.numero)).toEqual(numeros);
    intacto(t);
  });
  it('no toma por puntos los artículos y apartados', () => {
    const t = 'De acuerdo con el art. 1.º Del texto refundido y el apartado 2.º De la ley.';
    expect(ordenar(t).every((x) => x.tipo === 'parrafo')).toBe(true);
  });
  it('conserva las etiquetas que el juzgado escribe con punto', () => {
    const t = 'Clase de concurso. VOLUNTARIO.\nEntidad concursada. ANA PROBA SOUTO';
    expect(ordenar(t)).toEqual([{ tipo: 'datos', pares: [['Clase de concurso.', 'VOLUNTARIO.'], ['Entidad concursada.', 'ANA PROBA SOUTO']] }]);
    intacto(t);
  });
  it('no toma por puntos los números que no van en orden', () => {
    const t = 'Auto 2.- de fecha 3.- sin numeración.';
    expect(ordenar(t)).toEqual([{ tipo: 'parrafo', texto: t }]);
  });
  it('no pierde el texto que queda entre dos importes', () => {
    const t = 'Deudas: - BANCO A 10,00 € y además otra cosa distinta - BANCO B 20,00 €';
    intacto(t);
    expect(textoDeBloques(ordenar(t))).toContain('y además otra cosa distinta');
  });
  it('con un texto vacío no devuelve nada', () => expect(ordenar('')).toEqual([]));
  it('conserva todas las palabras de los edictos de prueba', () => {
    const dir = join(__dirname, '__fixtures__', 'edictos');
    const ficheros = readdirSync(dir).filter((f) => f.endsWith('.html'));
    expect(ficheros.length).toBeGreaterThan(0);
    for (const f of ficheros) intacto(leerEdicto(readFileSync(join(dir, f), 'utf-8'), f.replace('.html', '')).informacion_adicional);
  });
});
