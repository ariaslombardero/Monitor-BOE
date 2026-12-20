import { marked } from 'marked';
import { describe, expect, it } from 'vitest';
import type { DetalleEdicto, EdictoIndice } from './boe';
import { escapar, informeMarkdown, type DatosInforme } from './informe';

// Datos inventados
const indice: EdictoIndice = {
  id: 'BOE-J-2026-900001',
  fecha: '2026-12-04',
  titulo: 'A CORUÑA. Edicto de 27 de noviembre de 2026 en procedimiento concursal número 9001/2026.',
  seccion: null,
  organo: 'Sección de lo Mercantil',
  provincia: 'A Coruña',
  gallega: true,
  revisarAmbito: false,
  urlHtml: 'https://www.boe.es/diario_boe/txt.php?id=BOE-J-2026-900001',
  urlPdf: 'https://www.boe.es/boe_j/dias/2026/12/04/edi.php?id=BOE-J-2026-900001',
  pdfInfo: null,
};
const detalle = {
  id: indice.id,
  texto_completo: '',
  informacion_adicional: 'Concurso de D. Xoan Ficticio | con DNI 11111111X y *otros*.',
  deudores: [{ nombre: 'XOAN FICTICIO', nif: '11111111X', control: 'no_valido' }],
  deudor: 'XOAN FICTICIO',
  nif: null,
  nifNoValido: '11111111X',
  nifs: [],
  nifParcial: null,
  numero_concurso: '9001/2026',
  fecha_auto: '25/11/2026',
  tipoResolucion: 'Auto',
  objetoPublicacion: 'Notificación',
  organoJudicial: 'PLAZA Nº 3 DE LA SECCION DE LO MERCANTIL',
  localidad: null,
  provincia: 'A Coruña',
  nig: null,
  destinatarios: null,
} satisfies DetalleEdicto;

const base: DatosInforme = {
  idioma: 'castellano',
  ambito: 'Galicia',
  dias: [
    { fecha: '2026-12-04', estado: 'ok', numeroBoe: '301', edictos: [] },
    { fecha: '2026-12-06', estado: 'sin_suplemento', numeroBoe: null, edictos: [] },
  ],
  filas: [{ indice, detalle }],
  total: 9,
  porDia: { '2026-12-04': 9 },
  totalEspana: 300,
  filtro: { dia: '2026-12-04', texto: '', soloCoincidencias: false },
  extraccion: new Date(2026, 11, 14, 9, 30),
  cves: {},
};
const md = informeMarkdown(base);

const conDudas = informeMarkdown({ ...base, filas: [{ indice, detalle: { ...detalle, dudas: ['otro_deudor'] } }, { indice, detalle: null }] });

describe('informe de la búsqueda', () => {
  it('dice el filtro, los suplementos y los avisos', () => {
    expect(md).toContain('| Filtro aplicado | solo el 04/12/2026 |');
    expect(md).toContain('1 de 9 encontrados (Galicia)');
    expect(md).toContain('| [06/12/2026](https://www.boe.es/boe_j/dias/2026/12/06/index.php?l=J) | sin suplemento');
    expect(md).toContain('- Los datos se extraen de forma automática y pueden estar equivocados');
    expect(md).toContain('- Solo se incluye 1 de los 9 edictos encontrados');
    expect(md).toContain('letra o el carácter de control equivocados');
    expect(md).toContain('No se ha podido leer el CVE del PDF firmado:** BOE-J-2026-900001');
  });
  it('da cada edicto con su enlace al PDF firmado y el CIF/DNI/NIE avisado', () => {
    expect(md).toContain('11111111X (letra de control no válida)');
    expect(md).toContain('[https://www.boe.es/boe\\_j/dias/2026/12/04/edi.php?id=BOE-J-2026-900001](https://www.boe.es/boe_j/dias/2026/12/04/edi.php?id=BOE-J-2026-900001)');
  });
  it('no da el deudor ni el número si son dudosos, y lo avisa antes; también avisa del edicto que no se ha leído', () => {
    expect(conDudas).toContain('| Aviso | **Lea el edicto completo antes de usar estos datos. Puede haber más de un deudor');
    expect(conDudas).toMatch(/\| Aviso \|.*\n\| Resolución y objeto \|.*\n\| Deudor \| \(ver texto completo del edicto\) \|\n\| CIF\/DNI\/NIE \| \(ver texto completo del edicto\) \|/);
    expect(conDudas).toContain('| Aviso | **No se ha podido leer este edicto. Ábralo en el BOE.** |');
  });
  it('pone el texto completo por apartados, una línea por dato', () => {
    const apartados = [{ titulo: 'PROCEDIMIENTO', lineas: ['Concursal', '1. Número: 9001/2026'] }];
    const con = informeMarkdown({ ...base, filas: [{ indice, detalle: { ...detalle, apartados } }] });
    expect(con).toContain('**TEXTO COMPLETO DEL EDICTO**\n\n**PROCEDIMIENTO:**\n\n- Concursal\n- 1\\. Número: 9001/2026');
  });
  it('no rompe las tablas ni da formato a lo que escribe el juzgado', () => {
    const tablas = (marked.lexer(md) as any[]).filter((t) => t.type === 'table');
    expect(tablas.every((t) => t.rows.every((r: unknown[]) => r.length === 2))).toBe(true);
    const html = marked.parse(md) as string;
    expect(html).toContain('Xoan Ficticio | con DNI 11111111X y *otros*.');
    expect(escapar('a|b')).toBe('a\\|b');
  });
});
