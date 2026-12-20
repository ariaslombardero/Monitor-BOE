// Los avisos tienen que ser los mismos en todos los formatos. Datos inventados.
import { describe, expect, it } from 'vitest';
import { avisosEdicto, avisosGenerales } from './avisos';
import type { Deudor, DetalleEdicto, Duda, EdictoIndice, IndiceDia } from './boe';
import { filasTabla, jsonTexto } from './excel';
import { textos } from './i18n';
import { generarTxt } from './txt';

const T = textos('castellano');
const indice = { id: 'BOE-J-2026-900001', fecha: '2026-12-04', titulo: 'T', organo: null, provincia: 'Lugo', revisarAmbito: false, urlHtml: 'U', urlPdf: 'P' } as EdictoIndice;
const de = (deudor: Deudor, info: string, dudas: Duda[] = []) =>
  ({ deudores: [deudor], deudor: deudor.nombre, nif: deudor.nif, nifNoValido: null, nifParcial: null, informacion_adicional: info, apartados: [{ titulo: 'INFORMACIÓN ADICIONAL', lineas: [info] }], dudas }) as unknown as DetalleEdicto;
const ANA: Deudor = { nombre: 'ANA PROBA', nif: '00000000T', control: 'valido' };
const bien = de(ANA, 'Concurso de ANA PROBA, 00000000T');
const sinNumero = de({ nombre: 'ANA PROBA', nif: null, control: null }, 'Concurso de ANA PROBA');
const tapado = de({ nombre: 'ANA PROBA', nif: '00XXXX00T', control: 'parcial' }, 'Concurso de ANA PROBA, 00XXXX00T');
const dudoso = de(ANA, 'Concurso de ANA PROBA, 00000000T', ['no_coincide']);

describe('avisos', () => {
  it('avisa de lo que hay que leer, de la falta de número, del ámbito y de lo que no se ha leído', () => {
    expect(avisosEdicto({ indice, detalle: bien }, T)).toEqual([]);
    expect(avisosEdicto({ indice, detalle: sinNumero }, T)).toEqual([T.sinNumero]);
    expect(avisosEdicto({ indice, detalle: tapado }, T)).toEqual([T.sinNumero]);
    expect(avisosEdicto({ indice, detalle: { ...bien, otrosNumeros: ['X0000000T'] } }, T)).toEqual([T.otroNumero('X0000000T')]);
    expect(avisosEdicto({ indice, detalle: dudoso }, T)).toEqual([`${T.avisoLeer} ${T.dudas.no_coincide}`]);
    expect(avisosEdicto({ indice, detalle: null }, T)).toEqual([T.avisoNoLeido]);
    expect(avisosEdicto({ indice: { revisarAmbito: true }, detalle: bien }, T)).toEqual([T.revisarAmbito]);
  });

  it('el TXT, el Excel y el JSON dicen lo mismo de cada edicto', () => {
    for (const detalle of [bien, sinNumero, tapado, dudoso, null]) {
      const fila = { indice, detalle };
      const avisos = avisosEdicto(fila, T);
      const enTxt = generarTxt([fila], { extraccion: new Date(), desde: null, hasta: null, ms: 0 }).split('DOCUMENTO 001')[1].match(/^⚠️ AVISO: .+$/gmu) ?? [];
      expect(enTxt.map((a) => a.slice('⚠️ AVISO: '.length).toLowerCase())).toEqual(avisos.map((a) => a.toLowerCase()));
      expect(filasTabla([fila])[0][5].split('\n').filter(Boolean)).toHaveLength(avisos.length);
      expect(JSON.parse(jsonTexto([fila], {})).edictos[0].avisos).toEqual(avisos);
    }
    // El dato dudoso tampoco va a los campos del Excel
    expect(filasTabla([{ indice, detalle: dudoso }])[0].slice(6, 8)).toEqual([T.verTexto, T.verTexto]);
  });

  it('en la cabecera: siempre el general y, si la descarga no lo lleva todo, por qué', () => {
    expect(avisosGenerales([{ indice, detalle: bien }], { total: 1, dias: [{ estado: 'ok' } as IndiceDia] }, T)).toEqual([T.avisoGeneral]);
    const dias = [{ fecha: '2026-12-05', estado: 'error' }, { fecha: '2026-12-06', estado: 'sin_suplemento' }] as IndiceDia[];
    expect(avisosGenerales([{ indice, detalle: dudoso }, { indice, detalle: sinNumero }, { indice, detalle: null }], { total: 9, dias, cancelada: true }, T)).toEqual([
      T.avisoGeneral,
      T.erroresAviso(1),
      T.conDudas(2),
      T.conSinNumero(1),
      T.avisoFiltro(3, 9),
      T.avisoCancelada,
      T.avisoDias('05/12/2026'),
    ]);
  });
});
