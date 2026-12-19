// El índice de un día en que hubo también un BOE extraordinario: el BOE lleva al sumario de ese otro número.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '../../api/teju';

const sumario = (otros: string) => `<html><body><div id="indiceSumario"><h2>Boletín Oficial del Estado</h2>
  <div class="solapasMultiplesBOES"><ul><li class="current">Núm. 275</li>${otros}</ul></div></div></body></html>`;
const indice = `<html><body><h2>Boletín Oficial del Estado: miércoles 4 de noviembre de 2026</h2>
  <div class="solapasMultiplesBOES"><ul><li><a href="index.php?d=275">Núm. 275</a></li><li class="current">Núm. 274</li></ul></div><h3>A. Edictos</h3><h4>Sección</h4><h5>Lugo</h5>
  <ul><li class="notif"><p>LUGO. Edicto de 2 de noviembre de 2026 en procedimiento concursal número 1/2026</p><a href="/diario_boe/txt.php?id=BOE-J-2026-100001">HTML</a></li></ul></body></html>`;

const BASE = 'https://www.boe.es';
const respuesta = (html: string, ruta: string, status = 200) => Object.defineProperty(new Response(html, { status }), 'url', { value: BASE + ruta });
const pedir = async () => (await GET(new Request('http://localhost/api/teju?fecha=2026-11-04'))).json();

describe('día con BOE extraordinario', () => {
  beforeEach(() => void vi.useFakeTimers({ now: new Date('2026-12-19T12:00:00Z'), toFake: ['Date'] }));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const boe = (extra: string, ordinario: () => Response) =>
    vi.stubGlobal('fetch', async (u: string) => (u.includes('d=274') ? ordinario() : respuesta(extra, '/boe/dias/2026/11/04/index.php?d=275')));
  const enlace = '<li><a href="index.php?d=274">Núm. 274</a></li>';

  it('lee el Tablón Edictal del número ordinario', async () => {
    boe(sumario(enlace), () => respuesta(indice, '/boe_j/dias/2026/11/04/index.php?d=274&l=J'));
    const d = await pedir();
    expect(d).toMatchObject({ fecha: '2026-11-04', estado: 'ok', numeroBoe: '274' });
    expect(d.edictos.map((e: { id: string }) => e.id)).toEqual(['BOE-J-2026-100001']);
  });

  it('sin otro número ese día, no hubo suplemento', async () => {
    boe(sumario(''), () => respuesta('', '', 404));
    expect((await pedir()).estado).toBe('sin_suplemento');
  });

  it('si el otro número no se puede leer, es un error y no un día vacío', async () => {
    boe(sumario(enlace), () => respuesta('', '/boe_j/', 503));
    expect((await pedir()).estado).toBe('error');
  });

  it('una página que no es un sumario sigue siendo formato desconocido', async () => {
    boe('<html><body><p>Mantenimiento</p></body></html>', () => respuesta('', '', 404));
    expect((await pedir()).estado).toBe('formato_desconocido');
  });
});
