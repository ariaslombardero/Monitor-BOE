import { marked } from 'marked';
import { describe, expect, it } from 'vitest';
import type { DetalleEdicto, EdictoIndice } from './boe';
import { escapar, informeMarkdown } from './informe';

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

const md = informeMarkdown({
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
});

describe('informe de la búsqueda', () => {
  it('dice el filtro, los suplementos y los avisos', () => {
    expect(md).toContain('| Filtro aplicado | solo el 04/12/2026 |');
    expect(md).toContain('1 de 9 encontrados (Galicia)');
    expect(md).toContain('| [06/12/2026](https://www.boe.es/boe_j/dias/2026/12/06/index.php?l=J) | sin suplemento');
    expect(md).toContain('letra o el carácter de control equivocados');
    expect(md).toContain('No se ha podido leer el CVE del PDF firmado:** BOE-J-2026-900001');
  });
  it('da cada edicto con su enlace al PDF firmado y el CIF/DNI/NIE avisado', () => {
    expect(md).toContain('11111111X (letra de control no válida)');
    expect(md).toContain('[https://www.boe.es/boe\\_j/dias/2026/12/04/edi.php?id=BOE-J-2026-900001](https://www.boe.es/boe_j/dias/2026/12/04/edi.php?id=BOE-J-2026-900001)');
  });
  it('no rompe las tablas ni da formato a lo que escribe el juzgado', () => {
    const tablas = (marked.lexer(md) as any[]).filter((t) => t.type === 'table');
    expect(tablas.every((t) => t.rows.every((r: unknown[]) => r.length === 2))).toBe(true);
    const html = marked.parse(md) as string;
    expect(html).toContain('Xoan Ficticio | con DNI 11111111X y *otros*.');
    expect(escapar('a|b')).toBe('a\\|b');
  });
});
