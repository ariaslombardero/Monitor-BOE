// Deudor, NIF y demás campos con los edictos sintéticos (siempre) y con los reales descargados (si existen).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buscarDeudor, buscarDeudores, buscarNifDeudor, leerEdicto } from './parser';
import { buscarNifs, separarNumeros } from './nif';

const FIX = join(__dirname, '__fixtures__');
const sinteticas: Record<string, { esperado: { deudor: string; nif: string | null } }> = JSON.parse(
  readFileSync(join(FIX, 'referencias-sinteticas.json'), 'utf-8'),
);

describe('edictos sintéticos', () => {
  for (const [id, { esperado }] of Object.entries(sinteticas)) {
    it(`${id}: ${esperado.deudor}`, () => {
      const html = readFileSync(join(FIX, 'edictos', `${id}.html`), 'utf-8');
      const d = leerEdicto(html, id);
      expect(d.deudor).toBe(esperado.deudor);
      expect(d.nif).toBe(esperado.nif);
      // Resolución y objeto, copiados tal cual del edicto
      expect(d.tipoResolucion).toBe(/RESOLUCIÓN PROCESAL<\/h5>\s*<p class="parrafo">([^<]+)</.exec(html)?.[1]);
      expect(d.objetoPublicacion).toBe('Notificación');
      expect(d.numero_concurso).toMatch(/^900\d\/2026$/);
      expect(d.provincia).toMatch(/A Coruña|Lugo|Pontevedra|Ourense/);
    });
  }
  it('no toma el CIF del administrador concursal como NIF del deudor', () => {
    const d = leerEdicto(readFileSync(join(FIX, 'edictos', 'BOE-J-2026-900002.html'), 'utf-8'), 'BOE-J-2026-900002');
    expect(d.nifs).toContain('B15000003');
    expect(d.nif).not.toBe('B15000003');
  });
});

describe('varios deudores (datos inventados)', () => {
  const leer = (t: string) => buscarDeudores([t], buscarDeudor([t], []) ?? '').map((d) => [d.nombre, d.nif]);
  const A = 'Xoan Ficticio Vilar', B = 'María Exemplo Rivas';
  const PAREJA = [[A, 'X1234567L'], [B, '00000000T']];
  it.each<[string, string, (string | null)[][]]>([
    ['cada uno con su número', `del concurso de acreedores nª 355/26 de ${A} con D.N.I./NIE nº X1234567L y ${B}, DNI: 00000000T, con domicilio en A Coruña`, PAREJA],
    ['con el domicilio en medio', `declarar en concurso a D. ${A}, con NIE X1234567L, con domicilio en Lugo, y a Dª ${B}, mayor de edad, con DNI nº 00000000-T.`, PAREJA],
    ['los nombres primero y los números después', `Concurso ordinario núm. 1/2026 de D. ${A} y Dña. ${B} con NIE X1234567L y DNI 00000000T por auto`, PAREJA],
    ['sin tratamiento', `concurso de ${A} y ${B}, con números X1234567L y 00000000T.`, PAREJA],
    ['en los destinatarios', `Edicto relativo a los concursados Dª ${B}, NIF 00000000T, y D. ${A}, NIE X1234567L.`, [...PAREJA].reverse()],
    ['con los números tapados', `concurso de D. ${A}, con DNI ****1007A y Dña. ${B}, con DNI ****8758J`, [[A, '****1007A'], [B, '****8758J']]],
    ['con el número solo del segundo', `concurso de D. ${A} y Dña. ${B}, con DNI 00000000T.`, [[A, null], [B, '00000000T']]],
    ['sociedades, una sin CIF', 'en concurso voluntario a los deudores FICTICIA DO MAR, S.L., B27000009 y EXEMPLO DO MIÑO, S.L.U., con domicilio en Lugo', [['FICTICIA DO MAR, S.L.', 'B27000009'], ['EXEMPLO DO MIÑO, S.L.U.', null]]],
  ])('%s', (_, t, esperado) => expect(leer(t)).toEqual(esperado));

  it.each<[string, string]>([
    ['el administrador concursal', `concurso de D. ${A} con NIE X1234567L y administrador concursal D. Outro Exemplo Lago con DNI 00000000T`],
    ['el procurador', `concurso de D. ${A} con NIE X1234567L, representado por la procuradora Dª Outra Exemplo Lago, y Dª ${B} como letrada, DNI 00000000T`],
    ['el administrador del punto siguiente', `1.- Se declara en concurso a ${A} D.N.I. X1234567L\n2.- Se ha nombrado administrador concursal a Outro Exemplo Lago con DNI 00000000T`],
    ['los acreedores', `concurso de D. ${A} con NIE X1234567L y Acreedores Desconocidos`],
  ])('no toma por deudor a %s', (_, t) => expect(leer(t)).toEqual([[A, 'X1234567L']]));

  it('no parte las sociedades que llevan «y» en el nombre', () => {
    expect(leer('la mercantil MOLDES Y REFORMAS EXEMPLO SL con CIF B27000009')).toEqual([['MOLDES Y REFORMAS EXEMPLO SL', 'B27000009']]);
  });
  it('corta el nombre antes de lo que sigue', () => {
    expect(buscarDeudor([`la conclusión del concurso de ${A} y el archivo de las actuaciones`], [])).toBe(A);
    expect(buscarDeudor([`Declaro en concurso a D. ${A} 2.- El pasivo asciende a 10,00 euros`], [])).toBe(A);
  });
  it('salta el DNI del administrador aunque vaya en la línea siguiente', () => {
    expect(buscarNifDeudor('Se ha designado como administrador concursal:\nOutro Exemplo Lago, con DNI 00000000T\nDirección: Lugo', null).nif).toBeNull();
  });
});

const REALES = join(__dirname, '..', '..', 'pruebas', 'reales');
const hayReales = existsSync(join(REALES, 'referencias.json'));

describe('formas de nombrar al deudor en otros juzgados (nombres inventados)', () => {
  const casos: [string, string][] = [
    ['en el que figura como concursado/a TALLERES FICTICIOS DO NORTE S.A., CIF A00000000, se ha dictado', 'TALLERES FICTICIOS DO NORTE S.A.'],
    ['Declarar en situación de concurso al deudor persona jurídica: Construcciones Inventadas SL CIF: B00000000 Domicilio', 'Construcciones Inventadas SL'],
    ['en el procedimiento Concurso ordinario 477/2026 seguido frente a D./Dª. XOAN PROBA EXEMPLO (DNI nº 00000000T) por Auto', 'XOAN PROBA EXEMPLO'],
    ['Auto de declaración de concurso art 37 bis Trlc de Maria Proba-Ficticia Souto , cuyo contenido', 'Maria Proba-Ficticia Souto'],
    ['concurso sin masa de los deudores, persona natural D. Pedro Inventado Vilar, con NIE: X0000000T y Dña. Ana', 'Pedro Inventado Vilar'],
    ['Que en el procedimiento Concurso ordinario núm. 678/2024 de D.XOAN EXEMPLO VILAR con DNI00000000T por auto', 'XOAN EXEMPLO VILAR'],
    ['Acreedores del concurso sin masa nº 1029/2026 del deudor Dª.Ana Proba Souto con D.N.I.00000000T.', 'Ana Proba Souto'],
    ['se ha declarado en concurso voluntario, que se tramitará por el procedimiento express, a D./Dña. ANA EXEMPLO PROBA, con nº de identificación', 'ANA EXEMPLO PROBA'],
    ['concurso sin masa de D. Xoan Ficticio Souto nifnº00000000T, cuyo', 'Xoan Ficticio Souto'],
  ];
  it.each(casos)('%s', (texto, deudor) => expect(buscarDeudor([texto], [])).toBe(deudor));

  const otras: [string, string][] = [
    ['acuerda la conclusión del concurso de acreedores del/la deudor/a ANA PROBA EXEMPLO, DNI Nº 00000000T, con archivo', 'ANA PROBA EXEMPLO'],
    ['acuerda la declaración del concurso de acreedores del/la deudor/a D./Dª. XOAN EXEMPLO VILAR y el emplazamiento de los acreedores', 'XOAN EXEMPLO VILAR'],
    ['archivo de las actuaciones del concurso de acreedores del/la ANA PROBA SOUTO con NIF 00000000T y concesión', 'ANA PROBA SOUTO'],
    ['1.- Declarar en CONCURSO SIN MASA de acreedores a FICTICIA CONSTRUTORA SLU con CIF B00000000 y domicilio', 'FICTICIA CONSTRUTORA SLU'],
    ['1º Declarar el concurso VOLUNTARIO de acreedores a DOÑA ANA PROBA EXEMPLO mayor de edad, titular del NIF', 'ANA PROBA EXEMPLO'],
    ['se declara en CONCURSO SIN MASA a Don/Dña XOAN FICTICIO SOUTO, persona natural no empresaria', 'XOAN FICTICIO SOUTO'],
    ['1º. Se declara en concurso voluntario a:- DON XOAN PROBA LAGO mayor de edad, titular del NIE', 'XOAN PROBA LAGO'],
    ['Auto de declaración de concurso de fecha 8/9/26, referente a D.ª ANA EXEMPLO VIDAL, con DNI. 00XXX000-T.', 'ANA EXEMPLO VIDAL'],
    ['en el procedimiento número 1/16 , en que es concursadoEXEMPLO LIÑARES SL B00000000, por auto', 'EXEMPLO LIÑARES SL'],
    ['ESPECIAL DE MICROEMPRESAS de Dª ANA PROBA SOUTO, DNI: 00000000T. 3. CONCEDO A LA DEUDORA EL BENEFICIO DE LA EXONERACIÓN DEL PASIVO', 'ANA PROBA SOUTO'],
    ['se ha declarado en concurso voluntario al/a la deudor/a:\nXOAN EXEMPLO PROBA\n00000000T', 'XOAN EXEMPLO PROBA'],
    ['la conclusión del concurso de D. Noel Proba Exemplo, DNI 00000000T, y el archivo', 'Noel Proba Exemplo'],
  ];
  it.each(otras)('%s', (texto, deudor) => expect(buscarDeudor([texto], [])).toBe(deudor));

  it('no toma una frase del auto, ni a quien pide el concurso, como deudor', () => {
    expect(buscarDeudor(['el cese de las limitaciones del concursado. Al no haber sido solicitada en forma la exoneración del pasivo insatisfecho'], [])).toBeNull();
    expect(buscarDeudor(['la declaración en concurso del deudor mediante la remisión al Boletín Oficial del Estado para su publicación'], [])).toBeNull();
    expect(buscarDeudor(['se tramita el CONCURSO 1/2026 seguido a instancias de BANCO FICTICIO SA, con CIF A00000000'], ['Acreedores'])).toBeNull();
  });

  it('lee el nombre cuando solo está en los destinatarios', () => {
    expect(buscarDeudor([''], ['Auto conclusion concurso persona fisica sin masa de ANA PROBA EXEMPLO, con DNI 0000XXXX'])).toBe('ANA PROBA EXEMPLO');
    expect(buscarDeudor([''], ['Concurso Exemplo Dixital SL'])).toBe('Exemplo Dixital SL');
  });

  it('da a cada deudor su número aunque vaya pegado a la etiqueta o salga más adelante', () => {
    const leer = (t: string) => buscarDeudores([t], buscarDeudor([t], []) ?? '').map((d) => [d.nombre, d.nif]);
    expect(leer('Declarar el concurso VOLUNTARIO de acreedores a DON XOAN PROBA LAGO, mayor de edad, titular del NIF00.000.000-T y DOÑA ANA EXEMPLO SOUTO mayor de edad, titulardel NIF 00.000.001-R.')).toEqual([['XOAN PROBA LAGO', '00000000T'], ['ANA EXEMPLO SOUTO', '00000001R']]);
    expect(leer('se ha declarado en concurso a los cónyuges Ana Proba Souto y Xoan Exemplo Vilar, y se acuerda publicar: se declara en concurso voluntario a los cónyuges Ana Proba Souto con DNI 00000000T y Xoan Exemplo Vilar con DNI 00000001R')).toEqual([['Ana Proba Souto', '00000000T'], ['Xoan Exemplo Vilar', '00000001R']]);
  });

  it('no toma un apartado numerado como nombre', () => {
    const dest = ['1.- Abrir la fase de liquidación. 2.- Se declara disuelta la sociedad FICTICIA DO MAR S.L. y el cese'];
    expect(buscarDeudor(['', ...dest], dest)).toBe('FICTICIA DO MAR S.L.');
    expect(buscarDeudor([''], ['1.- Abrir la fase de liquidación'])).toBeNull();
  });
});

describe.skipIf(!hayReales)('edictos reales: calidad de la extracción', () => {
  it('detecta el deudor y el NIF en al menos el 95 % de los edictos', () => {
    const refs = JSON.parse(readFileSync(join(REALES, 'referencias.json'), 'utf-8')).edictos as Record<string, { texto_completo: string }>;
    let total = 0, conDeudor = 0, conNifEnTexto = 0, conNif = 0;
    for (const [id, ref] of Object.entries(refs)) {
      const d = leerEdicto(readFileSync(join(REALES, 'edictos', `${id}.html`), 'utf-8'), id);
      total++;
      if (d.deudor && d.deudor.length < 100 && !/\d{7}/.test(d.deudor)) conDeudor++;
      if (buscarNifs(ref.texto_completo).some((n) => n.valido)) {
        conNifEnTexto++;
        if (d.nif) conNif++;
      }
    }
    expect(conDeudor / total).toBeGreaterThanOrEqual(0.95);
    expect(conNif / conNifEnTexto).toBeGreaterThanOrEqual(0.95);
  });
});

describe('CIF/DNI/NIE con el control equivocado (datos inventados)', () => {
  it('lo da aparte, sin corregirlo, cuando no hay ninguno válido', () => {
    const r = buscarNifDeudor('Concursado D. Xoan Ficticio Proba dni. 11111111x. Administrador concursal Outro Exemplo, DNI 22222222J', 'Xoan Ficticio Proba');
    expect(r).toEqual({ nif: null, nifs: ['22222222J'], nifNoValido: '11111111X' });
  });
  it('prefiere el válido si lo hay', () => {
    expect(buscarNifDeudor('Xoan Ficticio Proba, DNI 11111111X, también con DNI 11111111H', 'Xoan Ficticio Proba').nifNoValido).toBeNull();
  });
});

describe('edicto completo y datos dudosos (datos inventados)', () => {
  const pagina = (info: string, dest = '') => `<html><body><div id="DOdocText"><h3 class="documento-tit">LUGO. Edicto de 14 de octubre de 2026 en procedimiento concursal número 1/2026.</h3>
    <div class="metadatos"><dl><dt>Publicado en:</dt><dd>Suplemento núm. 1</dd><dt>Referencia:</dt><dd>BOE-J-2026-900099</dd></dl></div><h4>EDICTO</h4><div id="textoxslt"><h5>ÓRGANO JUDICIAL</h5><p>Plaza de proba</p><p>Provincia: Lugo</p><h5>PROCEDIMIENTO</h5><p>Concursal</p><p>Número: 1/2026</p>
    <h5>RESOLUCIÓN PROCESAL</h5><p>Auto</p><p>Fecha: 25/09/2026</p><p>Objeto de la publicación edictal:</p><p>Notificación</p>${dest ? `<h5>DESTINATARIOS</h5><p>${dest}</p>` : ''}
    <p>Se hace saber que, para conocer íntegramente la resolución, podrá dirigirse a este órgano.</p>${info ? `<h5>INFORMACIÓN ADICIONAL</h5>${info}` : ''}
    <p>Lugo, 14 de octubre de 2026.- El/La Letrado/a de la Administración de Justicia, OUTRA PERSOA</p></div></div></body></html>`;
  const leer = (info: string, dest?: string) => leerEdicto(pagina(info, dest), 'BOE-J-2026-900099');

  it('da todos los apartados, en su orden y sin quitar nada', () => {
    const d = leer('<p>Concurso de D. XOAN PROBA LAGO, con DNI 00000000T.</p>', 'XOAN PROBA LAGO');
    expect(d.apartados?.map((a) => a.titulo)).toEqual(['EDICTO', 'ÓRGANO JUDICIAL', 'PROCEDIMIENTO', 'RESOLUCIÓN PROCESAL', 'DESTINATARIOS', 'INFORMACIÓN ADICIONAL']);
    expect(d.apartados?.[0].lineas).toEqual(['Publicado en: Suplemento núm. 1', 'Referencia: BOE-J-2026-900099']);
    expect(d.apartados?.[3].lineas).toEqual(['Auto', 'Fecha: 25/09/2026', 'Objeto de la publicación edictal: Notificación']);
    expect(d.dudas).toEqual([]);
  });
  it('no corta la información adicional en una línea que parece la firma', () => {
    const d = leer('<p>E D I C T O</p><p>En este órgano se tramita el asunto a 14 de octubre.</p><p>Concurso de D. XOAN PROBA LAGO, con DNI 00000000T.</p><p>El/La Letrado de la Administración de Justicia</p><p>Último párrafo.</p>');
    expect(d.informacion_adicional).toContain('XOAN PROBA LAGO');
    expect(d.informacion_adicional).toContain('Último párrafo.');
  });
  it.each<[string, string, string[]]>([
    ['sin nombre', '<p>Se publica la resolución dictada.</p>', ['sin_deudor']],
    ['un número que no se sabe de quién es', '<p>Concurso de D. XOAN PROBA LAGO, ANA EXEMPLO SOUTO, con DD.NN.II. 00000000T y 00000001R respectivamente.</p>', ['otro_deudor']],
    ['cónyuges y un solo nombre', '<p>Concurso de los cónyuges D. XOAN PROBA LAGO, con DNI 00000000T.</p>', ['otro_deudor']],
    ['«ambos» y un solo nombre', '<p>Concurso de D. XOAN PROBA LAGO, con DNI 00000000T, ambos con domicilio en Lugo.</p>', ['otro_deudor']],
    ['una frase no es un nombre', '<p>Se CONCEDE la exoneración. Concurso de Se CONCEDE a quien corresponda.</p>', ['sin_deudor']],
    ['control equivocado', '<p>Concurso de D. XOAN PROBA LAGO, con DNI 11111111X.</p>', ['control']],
    ['otra persona sin número detrás del deudor', '<p>Concurso de D. XOAN PROBA LAGO, con DNI 00000000T, y DOÑA ANA EXEMPLO SOUTO.</p>', ['otro_deudor']],
    ['el mismo nombre escrito de otra forma no es otra persona', '<p>Concurso de D. XOAN PROBA LAGO, con DNI 00000000T y Dª ANA EXEMPLO SOUTO, con DNI 00000001R. Exonerar a D. XOAN PROBA LAGO, con DNI 00000000T y Dª ANA EXEMPLO SOTO.</p>', []],
    ['dos números «respectivamente» y un solo nombre', '<p>Concurso de Dª ANA EXEMPLO SOUTO con NIF 00000000T y NIE X0000000T respectivamente.</p>', ['otro_deudor']],
    ['uno de los dos números, ilegible', '<p>Concurso de D. XOAN PROBA LAGO y Dª ANA EXEMPLO SOUTO, con DNI 00000000T y Z12345Q respectivamente.</p>', ['otro_deudor']],
    ['el número del administrador no es una duda', '<p>Concurso de D. XOAN PROBA LAGO, con DNI 00000000T. Administrador concursal: D. OUTRO FICTICIO, con DNI 00000001R.</p>', []],
  ])('dudas: %s', (_, info, dudas) => expect(leer(info).dudas).toEqual(dudas));
  it('segunda lectura: avisa si DESTINATARIOS nombra a otra persona', () => {
    const info = '<p>Concurso de D. XOAN PROBA LAGO, con DNI 00000000T.</p>';
    expect(leer(info, 'Acreedores de Xoán Proba Lago').dudas).toEqual([]);
    expect(leer(info, 'Acreedores').dudas).toEqual([]);
    expect(leer(info, 'Concurso de Ana Exemplo Souto').dudas).toEqual(['no_coincide']);
    expect(leer(info, 'Deudores Xoán Proba Lago y Ana Exemplo Souto').dudas).toEqual(['no_coincide']);
  });
  it('avisa si el edicto tiene apartados desconocidos o ninguno', () => {
    const html = pagina('<p>Concurso de D. XOAN PROBA LAGO, con DNI 00000000T.</p>');
    expect(leerEdicto(html.replace('INFORMACIÓN ADICIONAL', 'OTRO APARTADO'), 'x').dudas).toContain('formato');
    expect(leerEdicto(html.replace('id="textoxslt"', 'id="outro"'), 'x').dudas).toContain('formato');
  });
  it('lee los números pegados a la palabra de al lado', () => {
    const de = (info: string) => leer(`<p>${info}</p>`).deudores?.map((x) => `${x.nombre} ${x.nif}`);
    expect(de('referente al deudor XOAN PROBA LAGO, con DNI 00000000Ty ANA EXEMPLO SOUTO, con DNI 00000001R, se ha dictado auto')).toEqual(['XOAN PROBA LAGO 00000000T', 'ANA EXEMPLO SOUTO 00000001R']);
    expect(de('del deudor XOANPROBA LAGO 00000000-T Y ANA EXEMPLO SOUTO00000001-R, con domicilio en LUGO2º.- El mismo auto')).toEqual(['XOANPROBA LAGO 00000000T', 'ANA EXEMPLO SOUTO 00000001R']);
    expect(de('referente al deudor XOAN PROBA LAGO, con NIF 00000000Tse ha presentado el informe')).toEqual(['XOAN PROBA LAGO 00000000T']);
  });
  it('quita del nombre lo que lleva pegado', () => expect(leer('<p>Declarar el concurso voluntario a DON XOAN PROBA LAGOmayor de edad, titular del NIF 00.000.000-T.</p>').deudor).toBe('XOAN PROBA LAGO'));
  it('separa solo los números con el control correcto', () => {
    expect(separarNumeros('titular del CIF B-27.000.017EUID:ES36015')).toBe('titular del CIF B-27.000.017 EUID:ES36015');
    expect(separarNumeros('ANA00000000A y 2026/0000928 Primero')).toBe('ANA00000000A y 2026/0000928 Primero');
  });
  it('da aparte otro número del mismo deudor', () => {
    const d = leer('<p>Concurso de D. XOAN PROBA LAGO, titular del NIF 00.000.000-T (antes con NIE X0000000T).</p>');
    expect([d.nif, d.otrosNumeros, d.dudas]).toEqual(['00000000T', ['X0000000T'], []]);
  });
  it('quita la errata del juzgado delante del nombre', () => {
    expect(buscarDeudor(['', 'Concuso de Ana Proba Souto'], ['Concuso de Ana Proba Souto'])).toBe('Ana Proba Souto');
  });
  it('no toma por deudor al administrador concursal ni al procurador', () => {
    expect(buscarDeudor(['Nombrar como administrador concursal a la entidad EXEMPLO ASESORES SLP, del deudor D. XOAN PROBA LAGO'], [])).toBe('XOAN PROBA LAGO');
    expect(buscarDeudor(['siendo el deudor FICTICIA DO MAR S.L., y se entrega al Procurador de la mercantil concursada ANA EXEMPLO SOUTO para su fijación'], [])).toBe('FICTICIA DO MAR S.L.');
  });
  it('lee el número pegado a «Nº»', () => expect(buscarNifs('con N.I.E. NºX1234567L').map((n) => n.nif)).toEqual(['X1234567L']));
});
