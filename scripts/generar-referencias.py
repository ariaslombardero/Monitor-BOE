"""Genera los valores de referencia con las funciones de la versión 1 (scripts/referencia_v1.py).

Uso:  python -I scripts/generar-referencias.py [AAAA-MM-DD ...]

Produce dos juegos de datos:

1. pruebas/reales/ (fuera del control de versiones: contiene DNI y domicilios de personas reales)
   - indices/AAAA-MM-DD.html y edictos/BOE-J-....html tal como los sirve el BOE;
   - referencias.json con lo que extrae la versión 1 de cada edicto y de cada índice;
   - txt/AAAA-MM-DD-galicia.txt, el TXT de la versión 1 con una hora de extracción fija.
   Las pruebas de paridad (src/lib/paridad.test.ts) solo se ejecutan si esta carpeta existe.

2. src/lib/__fixtures__/ (sí se guarda en el repositorio: no tiene datos personales)
   - edictos sintéticos con la estructura real del BOE y datos inventados, con su referencia de la versión 1;
   - índices reales reducidos a los títulos (que no llevan nombres) y páginas de «sin suplemento» y «fuera de plazo».
"""
import importlib.util
import json
import random
import re
import sys
import time
from datetime import datetime
from pathlib import Path

import requests
from bs4 import BeautifulSoup

RAIZ = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('referencia_v1', RAIZ / 'scripts' / 'referencia_v1.py')
v1 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(v1)


class HoraFija(datetime):
    """La versión 1 pone la hora de extracción en el TXT; para comparar se fija."""

    @classmethod
    def now(cls, tz=None):
        return cls(2026, 12, 14, 9, 30, 0)


v1.datetime = HoraFija

REALES = RAIZ / 'pruebas' / 'reales'
FIXTURES = RAIZ / 'src' / 'lib' / '__fixtures__'
GAL = {'A Coruña', 'Lugo', 'Ourense', 'Pontevedra'}
UA = {'User-Agent': 'MonitorBOE-MencIA/2.0 (pruebas; Diputacion de Lugo)'}


def url_indice(fecha):
    a, m, d = fecha.split('-')
    return f'https://www.boe.es/boe_j/dias/{a}/{m}/{d}/index.php?l=J'


def referencia_edicto(monitor, html):
    texto = monitor.extract_text_from_html(html)
    if not texto:
        return None
    texto = texto.replace('\r\n', '\n')
    completo, destinatarios, info, adicional = monitor.extract_sections_from_text(texto)
    return {'texto': texto, 'texto_completo': completo, 'destinatarios': destinatarios, 'informacion_adicional': adicional, **info}


# ── 1. Datos reales (locales) ─────────────────────────────────────────────────
def reales(fechas):
    monitor = v1.BOEConcursalMonitor(output_dir=str(REALES / 'salida_v1'))
    sesion = requests.Session()
    sesion.headers.update(UA)
    (REALES / 'indices').mkdir(parents=True, exist_ok=True)
    (REALES / 'edictos').mkdir(parents=True, exist_ok=True)
    (REALES / 'txt').mkdir(parents=True, exist_ok=True)
    ref = {'indices': {}, 'edictos': {}}
    random.seed(7)
    for fecha in fechas:
        r = sesion.get(url_indice(fecha), timeout=60)
        if r.status_code != 200:
            print(fecha, 'sin suplemento', r.status_code)
            continue
        (REALES / 'indices' / f'{fecha}.html').write_bytes(r.content)
        # La versión 1 lee el índice con requests; aquí se le da el mismo HTML
        monitor.get_page = lambda url, _r=r: _r
        todos = monitor.find_concursal_documents(url_indice(fecha), scope='all')
        galicia = monitor.find_concursal_documents(url_indice(fecha), scope='galicia')
        ref['indices'][fecha] = {'all': todos, 'galicia': galicia}
        resto = [d for d in todos if d not in galicia]
        elegidos = galicia + random.sample(resto, min(8, len(resto)))
        for doc in elegidos:
            ident = doc['url'].split('id=')[1]
            rd = sesion.get(doc['url'], timeout=60)
            time.sleep(0.25)
            if rd.status_code != 200:
                continue
            (REALES / 'edictos' / f'{ident}.html').write_bytes(rd.content)
            ref['edictos'][ident] = {'titulo': doc['titulo'], 'url': doc['url'], 'fecha': fecha, **(referencia_edicto(monitor, rd.text) or {})}
        # TXT de Galicia de ese día, como lo genera la versión 1
        resultados = [{**d, **{k: v for k, v in ref['edictos'][d['url'].split('id=')[1]].items() if k != 'texto'}} for d in galicia if d['url'].split('id=')[1] in ref['edictos']]
        monitor.tablon_date = datetime.strptime(fecha, '%Y-%m-%d').strftime('%d/%m/%Y')
        ruta = monitor.generate_txt_report(resultados, '1.23 segundos')
        if ruta:
            (REALES / 'txt' / f'{fecha}-galicia.txt').write_bytes(Path(ruta).read_bytes())
            Path(ruta).unlink()
        print(fecha, 'concursales', len(todos), 'galicia', len(galicia), 'descargados', len(elegidos))
    (REALES / 'referencias.json').write_text(json.dumps(ref, ensure_ascii=False, indent=1), encoding='utf-8')


# ── 2. Fixtures sin datos personales ──────────────────────────────────────────
def letra_dni(numero):
    return 'TRWAGMYFPDXBNJZSQVHLCKE'[int(numero) % 23]


def control_cif(letra, digitos):
    s = sum(int(digitos[i]) for i in (1, 3, 5))
    for i in (0, 2, 4, 6):
        x = int(digitos[i]) * 2
        s += x // 10 + x % 10
    c = (10 - s % 10) % 10
    return 'JABCDEFGHI'[c] if letra in 'PQRSNW' else str(c)


DNI1 = '12345678' + letra_dni('12345678')        # 12345678Z
DNI2 = '00000023' + letra_dni('00000023')        # 00000023T
NIE1 = 'X1234567' + letra_dni('01234567')
CIF1 = 'B2700000' + control_cif('B', '2700000')
CIF2 = 'B3600000' + control_cif('B', '3600000')
CIF_AC = 'B1500000' + control_cif('B', '1500000')

CABECERA_DOC = """<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>{id} {titulo}</title>
<script>var x = 1;</script></head>
<body><div id="header"><ul><li><a href="/">Inicio</a></li><li><a href="/diario_boe/">Consultar el diario oficial BOE</a></li></ul></div>
<div id="franjaMigas"><p>Está Vd. en <a href="/">Inicio</a> &gt; Documento {id}</p></div>
<div id="contenedor"><div class="poolAgencia" id="contenido">
<h2 class="fuera">Documento {id}</h2>
<div class="enlacesDoc" id="barraSep">
<h3 class="documento-tit">{titulo}</h3>
<div class="metadatosDoc"><div class="metadatos"><dl>
<dt>Publicado en:</dt>
<dd>Suplemento del Tablón Edictal Judicial Único del «<abbr title="Boletín Oficial del Estado">BOE</abbr>» <abbr title="número">núm.</abbr> 307, de 11 de diciembre de 2026</dd>
<dt>Sección:</dt><dd>A. Edictos judiciales de carácter general</dd>
<dt>Departamento:</dt><dd>{departamento}</dd>
<dt>Referencia:</dt><dd>{id}</dd>
</dl></div>
<ul class="enlaces-doc sin-fondo"><li class="puntoPDF"><a href="../boe_j/dias/2026/12/11/edi.php?id={id}" title="Documento PDF de la publicación original">PDF</a></li></ul>
</div><!-- .metadatosDoc --></div><!-- .enlacesDoc -->
<div id="DOdocText"><h4>EDICTO</h4><div id="textoxslt">
{cuerpo}
</div></div>
<p class="linkSubir"><a href="#top">subir</a></p>
</div></div>
<div id="pie"><p>Agencia Estatal Boletín Oficial del Estado</p><p>Avda. de Manoteras, 54 - 28050 Madrid</p></div>
</body></html>
"""


def cuerpo(organo, direccion, localidad, cp, provincia, numero, nig, resolucion, fecha, destinatarios, adicional, firma, adicional_titulo='INFORMACIÓN ADICIONAL'):
    partes = [
        '<h5 class="articulo">ÓRGANO JUDICIAL</h5>',
        f'<p class="francesa">{organo}</p>',
        f'<p class="francesa">Dirección: {direccion}</p>',
        f'<p class="parrafo">Localidad: {localidad}</p>',
        f'<p class="parrafo">Código Postal: {cp}</p>',
        f'<p class="parrafo">Provincia: {provincia}</p>',
        '<p class="parrafo">Teléfono: 900000000</p>',
        '<p class="francesa">Correo electrónico: mercantil.proba@xustiza.gal</p>',
        '<h5 class="articulo">PROCEDIMIENTO</h5>',
        '<p class="parrafo">Concursal</p>',
        f'<p class="parrafo">Número: {numero}</p>',
    ]
    if nig:
        partes.append(f'<p class="parrafo">NIG: {nig}</p>')
    partes += [
        '<h5 class="articulo">RESOLUCIÓN PROCESAL</h5>',
        f'<p class="parrafo">{resolucion}</p>',
        f'<p class="parrafo">Fecha: {fecha}</p>',
        '<p class="parrafo">Objeto de la publicación edictal:</p>',
        '<p class="sangrado">Notificación</p>',
    ]
    if destinatarios:
        partes += ['<h5 class="articulo">DESTINATARIOS</h5>', f'<p class="parrafo">{destinatarios}</p>']
    partes.append('<p class="parrafo_2">Se hace saber que, para conocer íntegramente la resolución o resoluciones a que se refiere el edicto y demás actuaciones del procedimiento indicado, podrá dirigirse a este órgano u oficina judicial o a la sede judicial electrónica (https://sedejudicial.justicia.es/).</p>')
    if adicional_titulo:
        partes.append(f'<h5 class="articulo">{adicional_titulo}</h5>')
    partes += [f'<p class="parrafo">{p}</p>' for p in adicional]
    partes.append(f'<p class="parrafo_2">{firma}</p>')
    return '\n'.join(partes)


SINTETICOS = [
    {
        'id': 'BOE-J-2026-900001',
        'titulo': 'A CORUÑA. Edicto de 3 de diciembre de 2026 en procedimiento concursal número 9001/2026.',
        'departamento': 'TRIBUNALES DE INSTANCIA. SECCIÓN DE LO MERCANTIL/JUZGADOS DE LO MERCANTIL - A CORUÑA',
        'cuerpo': cuerpo(
            'PLAZA Nº 2 DE LA SECCION DE LO MERCANTIL DEL TRIBUNAL DE INSTANCIA', 'RÚA DE PROBA, S/N, 15001 A CORUÑA', 'A CORUÑA', '15001', 'A Coruña',
            '9001/2026', '1503047120260009001', 'Auto', '20/10/2026',
            f'Maria Proba Exemplo con Dni. 12.345.678-{DNI1[-1]} y Acreedores',
            [f'LETRADA FICTICIA, Letrado de la Administración de Justicia de la Plaza nº 2 HAGO SABER: Que en fecha 18 de Noviembre de 2026 se ha dictado auto en el que se ha acordado: 1.- ACORDAR LA CONCLUSIÓN DEL CONCURSO de Dña. MARIA PROBA EXEMPLO. 2.- CONCEDER la EXONERACIÓN DEL PASIVO INSATISFECHO a Dña. MARIA PROBA EXEMPLO, mayor de edad, con domicilio en Rúa Inventada 1, Lugo, con DNI.{DNI1[:8]}-{DNI1[-1]}. El deudor queda responsable del pago de los créditos no exonerables conforme a lo expuesto. En A CORUÑA, a veintiséis de noviembre de dos mil veintiséis. EL/LA LETRADO DE LA ADMINISTRACIÓN DE JUSTICIA,'],
            'A CORUÑA, 3 de diciembre de 2026.- El/La Letrado/a de la Administración de Justicia, LETRADA FICTICIA',
        ),
        'esperado': {'deudor': 'MARIA PROBA EXEMPLO', 'nif': DNI1},
    },
    {
        'id': 'BOE-J-2026-900002',
        'titulo': 'LUGO. Edicto de 4 de diciembre de 2026 en procedimiento concursal número 9002/2026.',
        'departamento': 'TRIBUNALES DE INSTANCIA. SECCIÓN DE LO MERCANTIL/JUZGADOS DE LO MERCANTIL - LUGO',
        'cuerpo': cuerpo(
            'PLAZA Nº 1 DE LA SECCION DE LO MERCANTIL DEL TRIBUNAL DE INSTANCIA DE LUGO', 'RÚA FICTICIA 2, 27001 LUGO', 'LUGO', '27001', 'Lugo',
            '9002/2026', '2702847120260009002', 'Auto', '01/12/2026',
            'Acreedores',
            [f'Que se ha dictado Auto de fecha 24/11/2026, en la que se ha declarado en situación de concurso de acreedores al deudor, y se acuerda publicar Edicto extractado, al amparo del art. 35 del TRLC, en el Tablón Edictal Judicial Único, con el siguiente contenido: Identificación del concursado: D. XOAN FICTICIO VILAR, DNI. {DNI2[:2]}.{DNI2[2:5]}.{DNI2[5:8]}-{DNI2[-1]}. Régimen de intervención de facultades de administración y disposición de sus bienes. Identidad del administrador: ADMINISTRACION CONCURSAL PROBA SLP, CIF {CIF_AC}, con domicilio profesional en Rúa Inventada 3, 27002 Lugo y dirección electrónica proba@exemplo.gal. Plazo de comunicación de créditos: 1 mes. DIRECCIÓN ELECTRÓNICA DEL REGISTRO PÚBLICO CONCURSAL: www.publicidadconcursal.es'],
            'LUGO, 4 de diciembre de 2026.- El/La Letrado/a de la Administración de Justicia, LETRADO FICTICIO',
        ),
        'esperado': {'deudor': 'XOAN FICTICIO VILAR', 'nif': DNI2},
    },
    {
        'id': 'BOE-J-2026-900003',
        'titulo': 'PONTEVEDRA. Edicto de 3 de diciembre de 2026 en procedimiento concursal número 9003/2026.',
        'departamento': 'TRIBUNALES DE INSTANCIA. SECCIÓN DE LO MERCANTIL/JUZGADOS DE LO MERCANTIL - PONTEVEDRA',
        'cuerpo': cuerpo(
            'PLAZA Nº 2 DE LA SECCION DE LO MERCANTIL DEL TRIBUNAL DE INSTANCIA', 'RUA FICTICIA S/N 2ª PLANTA', 'PONTEVEDRA', '36004', 'Pontevedra',
            '9003/2026', None, 'Auto', '03/12/2026',
            'Concurso de Exemplo Hoteles SL',
            ['Auto de declaración de concurso sin masa con un pasivo de 50.877 euros y llamamiento a los acreedores que representen, al menos, un 5% del pasivo a fin de que en el plazo de 15 días soliciten nombramiento de administrador concursal.'],
            'PONTEVEDRA, 3 de diciembre de 2026.- El/La Letrado/a de la Administración de Justicia, LETRADO FICTICIO',
        ),
        'esperado': {'deudor': 'Exemplo Hoteles SL', 'nif': None},
    },
    {
        'id': 'BOE-J-2026-900004',
        'titulo': 'VIGO. Edicto de 3 de diciembre de 2026 en procedimiento concursal número 9004/2026.',
        'departamento': 'TRIBUNALES DE INSTANCIA. SECCIÓN DE LO MERCANTIL/JUZGADOS DE LO MERCANTIL - PONTEVEDRA',
        'cuerpo': cuerpo(
            'PLAZA Nº 3 DE LA SECCION DE LO MERCANTIL DEL TRIBUNAL DE INSTANCIA', 'RÚA DE PROBA 4, VIGO', 'VIGO', '36201', 'Pontevedra',
            '9004/2026', '3605747120260009004', 'Auto', '02/12/2026',
            'Acreedores',
            [f'Que en el procedimiento referenciado se ha dictado auto de declaración de concurso consecutivo de la mercantil FICTICIA DO MAR, S.L., con CIF {CIF2[0]}-{CIF2[1:3]}.{CIF2[3:6]}.{CIF2[6:]}, y domicilio en Vigo. Se acuerda la apertura de la fase de liquidación.'],
            'VIGO, 3 de diciembre de 2026.- El/La Letrado/a de la Administración de Justicia, LETRADO FICTICIO',
        ),
        'esperado': {'deudor': 'FICTICIA DO MAR, S.L.', 'nif': CIF2},
    },
    {
        'id': 'BOE-J-2026-900005',
        'titulo': 'OURENSE. Edicto de 2 de diciembre de 2026 en procedimiento concursal número 9005/2026.',
        'departamento': 'TRIBUNALES DE INSTANCIA. SECCIÓN DE LO MERCANTIL/JUZGADOS DE LO MERCANTIL - OURENSE',
        'cuerpo': cuerpo(
            'PLAZA Nº 1 DE LA SECCION DE LO MERCANTIL DEL TRIBUNAL DE INSTANCIA', 'RÚA DE PROBA 5', 'OURENSE', '32003', 'Ourense',
            '9005/2026', '3205447120260009005', 'Decreto', '28/11/2026',
            f'PEDRO INVENTADO SOUTO, con NIE {NIE1[0]}-{NIE1[1:8]}-{NIE1[-1]}',
            ['', 'A N U N C I A: Que en el concurso de PEDRO INVENTADO SOUTO se ha presentado el informe de la administración concursal y la lista de acreedores, que pueden consultarse en la oficina judicial.'],
            'OURENSE, 2 de diciembre de 2026.- El/La Letrado/a de la Administración de Justicia, LETRADO FICTICIO',
            adicional_titulo=None,
        ),
        'esperado': {'deudor': 'PEDRO INVENTADO SOUTO', 'nif': NIE1},
    },
]


def reducir_indice(html, extra_no_concursal=15):
    """Deja solo lo que lee el parser: título del día, encabezados y edictos. Los títulos no llevan nombres."""
    s = BeautifulSoup(html, 'lxml')
    piezas, otros = [], 0
    for el in s.find_all(['h2', 'h3', 'h4', 'h5', 'li']):
        if el.name == 'li':
            if 'notif' not in (el.get('class') or []):
                continue
            p = el.find('p')
            concursal = p is not None and re.search(r'procedimiento\s+concursal', p.get_text(), re.I)
            if not concursal:
                if otros >= extra_no_concursal:
                    continue
                otros += 1
        elif el.name == 'h2' and 'Boletín' not in el.get_text():
            continue
        piezas.append(str(el))
    return '<!DOCTYPE html>\n<html lang="es"><head><meta charset="utf-8"><title>Índice reducido</title></head><body>\n<div id="indiceSumario">\n' + '\n'.join(piezas) + '\n</div></body></html>\n'


def fixtures():
    (FIXTURES / 'edictos').mkdir(parents=True, exist_ok=True)
    (FIXTURES / 'indices').mkdir(parents=True, exist_ok=True)
    monitor = v1.BOEConcursalMonitor(output_dir=str(REALES / 'salida_v1'))
    ref = {}
    for caso in SINTETICOS:
        html = CABECERA_DOC.format(**{k: caso[k] for k in ('id', 'titulo', 'departamento', 'cuerpo')})
        (FIXTURES / 'edictos' / f"{caso['id']}.html").write_text(html, encoding='utf-8', newline='\n')
        ref[caso['id']] = {'titulo': caso['titulo'], 'esperado': caso['esperado'], **referencia_edicto(monitor, html)}
    # TXT de la versión 1 con los sintéticos, para comprobar el formato carácter a carácter
    resultados = []
    for caso in SINTETICOS:
        r = ref[caso['id']]
        resultados.append({'titulo': caso['titulo'], 'url': f"https://www.boe.es/diario_boe/txt.php?id={caso['id']}", **{k: r[k] for k in ('deudor', 'cif_dni_nie', 'numero_concurso', 'fecha_auto', 'informacion_adicional')}})
    monitor.tablon_date = '11/12/2026'
    ruta = monitor.generate_txt_report(resultados, '1.23 segundos')
    (FIXTURES / 'referencia-v1.txt').write_bytes(Path(ruta).read_bytes())
    Path(ruta).unlink()
    (FIXTURES / 'referencias-sinteticas.json').write_text(json.dumps(ref, ensure_ascii=False, indent=1), encoding='utf-8', newline='\n')

    # Índices reducidos: un día normal y el del edicto de O Porriño
    for fecha in ('2026-12-11', '2026-09-21'):
        local = REALES / 'indices' / f'{fecha}.html'
        html = local.read_bytes() if local.exists() else requests.get(url_indice(fecha), headers=UA, timeout=60).content
        (FIXTURES / 'indices' / f'{fecha}.html').write_text(reducir_indice(html.decode('utf-8')), encoding='utf-8', newline='\n')
    # Página de un día que ya no es de acceso libre (sin datos de edictos)
    r = requests.get(url_indice('2026-07-10'), headers=UA, timeout=60)
    (FIXTURES / 'indices' / 'fuera-de-plazo.html').write_text(r.content.decode('utf-8'), encoding='utf-8', newline='\n')
    print('fixtures:', len(SINTETICOS), 'edictos sintéticos e índices reducidos')


if __name__ == '__main__':
    fechas = sys.argv[1:] or ['2026-12-07', '2026-12-09', '2026-12-11', '2026-12-12', '2026-09-21']
    reales(fechas)
    fixtures()
