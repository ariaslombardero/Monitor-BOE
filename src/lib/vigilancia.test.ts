import { describe, expect, it } from 'vitest';
import { cruzar, encajaParcial, leerLista, normalizarNombre, prepararLista } from './vigilancia';

const edicto = {
  nifs: ['11111111H'],
  nifNoValido: null as string | null,
  nifParcial: null,
  deudor: 'MARIA PROBA EXEMPLO SOUTO',
  informacion_adicional: 'Se concede la exoneración a Dña. MARÍA PROBA EXEMPLO SOUTO, con DNI 11.111.111-H.',
  destinatarios: 'Maria Proba Exemplo Souto con Dni. 11.111.111-H y Acreedores',
};

describe('lista de deudores', () => {
  it('lee NIF y nombres con distintos separadores y formatos', () => {
    const l = leerLista('NIF;Nombre\n11.111.111-h;Exemplo Souto, Maria Proba\nB-36.000.024\tPANADERÍA FICTICIA S.L.\nPEREZ GOMEZ ANA 12345678Z\n\nSoloNombre Apellido');
    expect(l.map((v) => v.nif)).toEqual(['11111111H', 'B36000024', '12345678Z', null]);
    expect(l[0].nombre).toBe('Exemplo Souto Maria Proba');
    expect(l[2].nombre).toBe('PEREZ GOMEZ ANA');
    expect(l[3].nombre).toBe('SoloNombre Apellido');
    expect(leerLista('32.778.943-x;')[0].original).toBe('32.778.943-x');
  });

  it('cruza por NIF aunque el formato sea distinto', () => {
    const c = cruzar(edicto, prepararLista(leerLista('11.111.111-H')));
    expect(c.map((x) => x.tipo)).toEqual(['nif']);
  });

  it('cruza también con el segundo deudor, aunque su número esté tapado o mal', () => {
    const dos = (nif: string, control: 'parcial' | 'no_valido') => ({ ...edicto, deudores: [{ nombre: edicto.deudor, nif: '11111111H', control: 'valido' as const }, { nombre: 'Xoan Ficticio Vilar', nif, control }] });
    expect(cruzar(dos('22XXX222J', 'parcial'), prepararLista(leerLista('22222222J')))[0]?.tipo).toBe('nif_parcial');
    expect(cruzar(dos('22222222X', 'no_valido'), prepararLista(leerLista('22222222J')))[0]?.tipo).toBe('nif_numero');
    expect(cruzar(dos('22XXX222J', 'parcial'), prepararLista(leerLista('Ficticio Vilar, Xoán')))[0]?.tipo).toBe('nombre');
  });

  it('cruza por nombre sin tildes, en otro orden o con coma', () => {
    expect(cruzar(edicto, prepararLista(leerLista('EXEMPLO SOUTO, MARIA PROBA')))[0]?.tipo).toBe('nombre');
    expect(cruzar(edicto, prepararLista(leerLista('María Proba Exemplo Souto')))[0]?.tipo).toBe('nombre');
    expect(cruzar(edicto, prepararLista(leerLista('Maria Exemplo')))).toEqual([]);
    // Segundo deudor del mismo edicto, solo en el texto
    const dos = { ...edicto, informacion_adicional: 'concurso de los deudores Xoan Ficticio, NIF 33333333P y de Ana María Inventada Gómez, NIF 22222222J' };
    expect(cruzar(dos, prepararLista(leerLista('INVENTADA GOMEZ, ANA MARIA')))[0]?.tipo).toBe('nombre');
    expect(cruzar(dos, prepararLista(leerLista('ANA GOMEZ RODRIGUEZ')))).toEqual([]);
  });

  it('cruza con NIF tapados por el juzgado', () => {
    expect(encajaParcial('12XXXX78Z', '12345678Z')).toBe(true);
    expect(encajaParcial('12XXXX78Z', '22345678Z')).toBe(false);
    const c = cruzar({ ...edicto, nifs: [], nifParcial: '11XXX111H', deudor: null, informacion_adicional: '', destinatarios: null }, prepararLista(leerLista('11111111H')));
    expect(c[0]?.tipo).toBe('nif_parcial');
  });

  it('cruza por el número cuando el edicto publica otra letra, y lo distingue', () => {
    const mal = { ...edicto, nifs: [], nifNoValido: '11111111X', deudor: null, informacion_adicional: '', destinatarios: null };
    expect(cruzar(mal, prepararLista(leerLista('11111111H')))[0]?.tipo).toBe('nif_numero');
    expect(cruzar(mal, prepararLista(leerLista('11111111')))[0]?.tipo).toBe('nif_numero');
    expect(cruzar(mal, prepararLista(leerLista('22222222J')))).toEqual([]);
  });

  it('ignora la forma de sociedad al comparar nombres', () => {
    expect(normalizarNombre('Panadería Ficticia, S.L.')).toBe(normalizarNombre('PANADERIA FICTICIA SL'));
  });
});
