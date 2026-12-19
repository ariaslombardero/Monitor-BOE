# Qué publica el Tablón Edictal Judicial Único sobre procedimientos concursales

Análisis hecho el 14/12/2026 para que los textos y los datos de Monitor BOE se ajusten a lo que el BOE publica de verdad.

## Fuentes

- BOE, «TEJU. Información y preguntas frecuentes»: https://www.boe.es/edictos_judiciales/preguntas_frecuentes.php
- Sumarios reales del suplemento de los días 21/09, 07/12, 09/12, 11/12 y 12/12/2026: 10.168 edictos, de ellos 1.520 concursales.
- 107 edictos concursales de Galicia leídos apartado por apartado.
- Recorrido de los 104 días accesibles entre el 14/08 y el 12/12/2026: 32.226 edictos concursales, de ellos 1.400 de Galicia. Ese recorrido no leyó los días con BOE extraordinario; repetido el 19/12/2026 con ellos (106 suplementos, desde el 19/08): 36.724 y 1.604.

## Lo que dice el BOE

- Desde el 1 de junio de 2021, las resoluciones y comunicaciones procesales que por ley debían fijarse en un tablón de anuncios o publicarse en un diario oficial se publican en el «Suplemento del Tablón Edictal Judicial Único» del BOE. Hoy lo regula el Real Decreto-ley 6/2023.
- **Periodicidad:** con carácter habitual, cada edición diaria del BOE contiene este suplemento, pero algún día puede no haberlo. El domingo 13/12/2026 no lo hubo.
- **Secciones:** tiene dos, A) edictos judiciales de carácter general y B) edictos judiciales de carácter particular.
- **Acceso:** los edictos son libremente accesibles durante 4 meses. Después solo se consultan con el CVE del edicto o con el servicio «Mis edictos judiciales».
- **Idioma:** se publican en castellano. Los juzgados pueden enviar también la versión en la lengua cooficial.
- **El NIF:** que aparezca depende de que el juzgado lo haya consignado bien. El propio BOE lo advierte para sus alertas por NIF.

## Lo que se ve en los datos

### En el sumario

- **Cómo se reconoce un edicto concursal:** el título sigue siempre la forma «CIUDAD. Edicto de [fecha] en procedimiento concursal número N/AAAA.». En los 5 días revisados no hay ningún otro título con «concurs». Filtrar por «procedimiento concursal» en el título no pierde ninguno.
- **Sección:** 1.299 de los 1.520 concursales (85 %) están en la A y 221 (15 %) en la B. Hay que leer las dos.
- **Tipo de órgano:**

| Órgano | Edictos | Porcentaje |
|---|---|---|
| Sección de lo Mercantil / Juzgados de lo Mercantil | 1.381 | 91 % |
| Sección Civil / Juzgados de Primera Instancia | 86 | 6 % |
| Sección Civil y de Instrucción | 53 | 3 % |

- **Volumen de toda España:** entre 39 y 572 edictos concursales al día en los días revisados.
- **Provincia:** el sumario agrupa los edictos por provincia. Galicia se identifica por los encabezados «A Coruña», «Lugo», «Ourense» y «Pontevedra», sea cual sea el partido judicial. El filtro antiguo por nombres de ciudad no cogía a O Porriño.

### En cada edicto

- **Apartados fijos:** ÓRGANO JUDICIAL, PROCEDIMIENTO y RESOLUCIÓN PROCESAL aparecen siempre. INFORMACIÓN ADICIONAL falta en 1 de los 107 edictos. DESTINATARIOS falta en 24.
- **PROCEDIMIENTO:** dice siempre «Concursal», con «Número» y «NIG».
- **RESOLUCIÓN PROCESAL:** da el tipo de resolución y su fecha.
  - En la muestra de Galicia: Auto 102, Providencia 4, Sentencia 1.
  - En toda España el 11/12 (339 edictos) aparecen también Diligencia y Acuerdo.
- **Objeto de la publicación edictal:**
  - En Galicia: Notificación 96, Emplazamiento 11.
  - A veces lleva un plazo («Plazo: 15 días»).
- **Firma:** la INFORMACIÓN ADICIONAL termina con la firma del Letrado o la Letrada de la Administración de Justicia en los 106 edictos que la tienen.
- **NIF:** algunos juzgados lo publican con cifras tapadas, por ejemplo «12XXXX78Z» o «***4567**».
- **NIF con el control equivocado:** algunos edictos publican un DNI cuya letra no corresponde al número (se vio en un edicto de A Coruña del 04/12/2026). En la muestra de Galicia no hay otro caso. La app no lo corrige, porque el error puede estar en la letra o en el número: lo muestra con un aviso y, en el cruce con la lista, coincide por el número.
- **CVE:** el código de verificación electrónica (por ejemplo, «BOE-J-2026-0123abcd…», 40 cifras hexadecimales) no es la referencia BOE-J. Solo aparece en el PDF firmado: en el margen («cve: … Verificable en https://www.boe.es») y en sus metadatos (Subject y XMP). La página HTML del edicto no lo trae.

## Consecuencias para la aplicación

- **Textos:** se parte de la redacción original de la versión anterior. La frase «monitor automatizado» se cambió por «Busca en el Tablón Edictal Judicial Único del BOE los edictos de procedimientos concursales», porque la app no busca sola: cada búsqueda la inicia una persona. No se describen figuras jurídicas, como el concurso de acreedores o la exoneración, que la app no analiza.
- **Clasificación de «tipo de acto»:** se retira. Era una deducción a partir del texto. En su lugar se muestran, tal cual, la resolución procesal y el objeto de la publicación edictal que publica el edicto.
- **Etiquetas:** las de siempre, Deudor, CIF/DNI/NIE, Nº concurso y Fecha auto. Cuando la resolución no es un auto, se dice cuál es, por ejemplo «Fecha providencia».
- **Avisos:** «sin suplemento» no se atribuye a un día de la semana. El límite de 4 meses se explica con el CVE, como hace el BOE.
