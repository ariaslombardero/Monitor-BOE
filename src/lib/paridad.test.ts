// Paridad con la versión 1: con el mismo HTML, el parser nuevo debe dar exactamente el mismo texto, la misma
// INFORMACIÓN ADICIONAL, el mismo número y la misma fecha que scripts/referencia_v1.py.
// - Los edictos sintéticos (src/lib/__fixtures__) se comprueban siempre.
// - Los edictos reales (pruebas/reales, fuera del repositorio por llevar datos personales) solo si existen:
//   se descargan con `npm run referencias`.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fechaV1, informacionAdicionalV1, numeroV1, recorteV1, textoDePagina } from './parser';

interface Ref {
  texto: string;
  texto_completo: string;
  informacion_adicional: string;
  numero_concurso: string;
  fecha_auto: string;
}

const V1_SIN_DATO = '(ver texto completo del edicto)';

function comprobar(html: string, ref: Ref) {
  const texto = (textoDePagina(html) ?? '').replace(/\r\n/g, '\n');
  expect(texto).toBe(ref.texto);
  const completo = recorteV1(texto);
  expect(completo).toBe(ref.texto_completo);
  expect(informacionAdicionalV1(completo)).toBe(ref.informacion_adicional);
  expect(numeroV1(completo) ?? V1_SIN_DATO).toBe(ref.numero_concurso);
  expect(fechaV1(completo) ?? V1_SIN_DATO).toBe(ref.fecha_auto);
}

const FIX = join(__dirname, '__fixtures__');
const sinteticas: Record<string, Ref> = JSON.parse(readFileSync(join(FIX, 'referencias-sinteticas.json'), 'utf-8'));

describe('paridad con la versión 1: edictos sintéticos', () => {
  for (const [id, ref] of Object.entries(sinteticas)) {
    it(id, () => comprobar(readFileSync(join(FIX, 'edictos', `${id}.html`), 'utf-8'), ref));
  }
});

const REALES = join(__dirname, '..', '..', 'pruebas', 'reales');
const hayReales = existsSync(join(REALES, 'referencias.json'));

describe.skipIf(!hayReales)('paridad con la versión 1: edictos reales', () => {
  const refs: { edictos: Record<string, Ref> } = hayReales ? JSON.parse(readFileSync(join(REALES, 'referencias.json'), 'utf-8')) : { edictos: {} };
  for (const [id, ref] of Object.entries(refs.edictos)) {
    it(id, () => comprobar(readFileSync(join(REALES, 'edictos', `${id}.html`), 'utf-8'), ref));
  }
});
