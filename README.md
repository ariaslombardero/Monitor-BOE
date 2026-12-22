# 📰 Monitor de edictos concursales del BOE

<div align="center">

![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript)
![TailwindCSS](https://img.shields.io/badge/TailwindCSS-4-06B6D4?style=for-the-badge&logo=tailwindcss)
![Vitest](https://img.shields.io/badge/Vitest-pruebas-6E9F18?style=for-the-badge&logo=vitest)
![Versión](https://img.shields.io/badge/Versión-2.0-1D4ED8?style=for-the-badge)
![Estado](https://img.shields.io/badge/Estado-Activo-success?style=for-the-badge)

**Busca en el Tablón Edictal Judicial Único del BOE los edictos de procedimientos concursales, extrae sus datos y genera informes descargables, con el PDF firmado de cada edicto a un clic.**

> **Proyecto personal y demo pública.** No es un servicio oficial de ninguna administración.

<br/>

### [🚀 Abrir la aplicación](https://monitorboe.vercel.app) · [▶️ Ver el vídeo de presentación](https://vimeo.com/1257257905)

<br/>

<a href="https://vimeo.com/1257257905"><img src="./docs/capturas/demo.webp" alt="Demostración con edictos inventados: al pulsar el CIF/DNI/NIE de una tarjeta se abre el PDF firmado y dos rotuladores marcan las líneas del deudor y de su número" width="100%" /></a>

<img src="./docs/capturas/inicio.png" alt="Monitor de edictos concursales del BOE al iniciarse: el ámbito, las fechas y el botón Buscar edictos" width="100%" />

<br/>

[🎯 Qué es](#-qué-es-el-monitor-de-edictos-concursales-del-boe) · [📌 Características](#-características) · [⚖️ Cómo busca](#️-cómo-busca-y-extrae-los-datos) · [🗓️ Fuentes](#️-fuentes-de-los-datos-y-comprobación-del-filtro) · [🏗️ Arquitectura](#️-arquitectura) · [⚡ Instalación](#-instalación-y-puesta-en-marcha) · [📄 Uso](#-uso)

</div>

---

> **Nota:** Este proyecto demuestra la viabilidad de crear herramientas de productividad avanzadas utilizando metodologías de **Vibe Coding** (Inteligencia Artificial Generativa), acelerando radicalmente el ciclo de desarrollo desde la idea al despliegue.

---

## 🎯 ¿Qué es el Monitor de edictos concursales del BOE?

El **Monitor de edictos concursales del BOE** es una aplicación web que busca en el [Tablón Edictal Judicial Único](https://www.boe.es/edictos_judiciales/) del BOE los edictos de procedimientos concursales, extrae sus datos, estructura la información y genera informes descargables en TXT, PDF, Word, Markdown, Excel y JSON. Permite filtrar los edictos de Galicia, de la provincia de Lugo o de toda España, buscar por fecha concreta o rango de fechas, y guarda un historial de las últimas búsquedas.

**Nota sobre el uso:** Esta aplicación está pensada como un apoyo para facilitar la labor del personal técnico y administrativo. No pretende sustituir el criterio técnico, la supervisión ni la capacidad de decisión del personal especializado ni de los servicios jurídicos. El texto oficial es siempre el del BOE.

> 🏛️ **Versión para la Administración.** Esta es la versión personal y pública. Existe una adaptación para [**MencIA**](https://mencia.deputacionlugo.org/), la estrategia de IA de la Diputación de Lugo, que se mantiene por separado. Esta demo no es un servicio oficial de la entidad.

> [!NOTE]
> **Privacidad:** la aplicación no tiene base de datos ni guarda edictos: cada búsqueda lee el BOE en ese momento, y las funciones del servidor solo hacen de pasarela porque el BOE no deja leer sus páginas desde el navegador. La lista de deudores, el historial y las preferencias se guardan solo en tu navegador, y el cruce se hace en tu equipo. No usa modelos de IA.

---

## 📌 Características

- 🗺️ **Galicia completa** — Un edicto es gallego si el BOE lo publica bajo A Coruña, Lugo, Ourense o Pontevedra, sea cual sea el juzgado que lo emite. Así entran todos los partidos judiciales, también los que no son capital de provincia, como O Porriño. Una lista de ciudades gallegas sirve de red de seguridad: si no coincide con la provincia del BOE, el edicto entra igualmente con el aviso «Revisar el ámbito». También se puede elegir **Provincia de Lugo** o **Toda España**.
- 📅 **Cuatro formas de elegir las fechas** — **Último publicado** (por defecto), **Un día**, **Desde – hasta** (hasta un mes) y **Desde mi última consulta**, que cubre los días que faltan, fines de semana incluidos. Las fechas de más de 4 meses se avisan antes de buscar.
- ⚡ **Resultados según llegan** — Los edictos se leen ocho a la vez y cada tarjeta se rellena cuando llega, con la barra «Leídos 21 de 115» y el botón **Cancelar**. Un día de Galicia tarda alrededor de un segundo; once días (115 edictos), unos 8 segundos.
- 📝 **El TXT de siempre, con mejores datos** — Mismo nombre de archivo, misma cabecera y el mismo bloque «DOCUMENTO 001» por edicto, con el enlace al BOE y la información adicional completa. Solo se le añaden las líneas «⚠️ AVISO:» y, si la información adicional no basta para identificar al deudor, el **texto completo del edicto**. Lo que no se detecta, o es dudoso, dice «(ver texto completo del edicto)».
- 🚩 **Los mismos avisos en todas partes** — La tarjeta, el TXT, el Excel, el JSON y los informes avisan, junto a los datos, si hay que leer el edicto completo y por qué, si falta el CIF/DNI/NIE o si el edicto no se ha podido leer. También si la descarga no lo lleva todo: un filtro, un día sin leer o una búsqueda cancelada. Los datos dudosos no van a los campos de las descargas, y **Solo los que hay que leer completos** deja esos edictos solos en la lista.
- 🔎 **Deudor y CIF/DNI/NIE validados** — El deudor se busca en «Identificación del concursado», en frases como «concurso de D./Dña./la mercantil…» y en DESTINATARIOS. El CIF/DNI/NIE solo se da si su letra o carácter de control es correcto, y se descarta el del administrador concursal. Si el concurso es de varias personas o empresas, salen todas, cada una con el suyo. En una muestra de edictos reales aciertan en más del 95 % de los casos.
- ⚠️ **Control equivocado, avisado** — Si el edicto publica un CIF/DNI/NIE cuya letra no corresponde al número, se muestra en ámbar con el aviso «La letra no corresponde al número: compruébelo en el PDF». No se corrige, porque el error puede estar en la letra o en el número. Los DNI con cifras tapadas («12XXXX78Z») se muestran como «parcial».
- 📚 **Resultados por páginas** — De 20 en 20, con los números al final de la lista y salto a cualquier página desde la barra de arriba. Las descargas y los filtros abarcan todas. **Nueva búsqueda** vacía la pantalla para empezar otra.
- 📄 **La información adicional, a la vista** — En cada tarjeta, con sus puntos numerados, importes y párrafos separados sin cambiar las palabras del edicto, el CIF/DNI/NIE resaltado y «Seguir leyendo» si es larga. Antes, en el mismo orden que el PDF firmado, el resto del edicto tal como lo publica el BOE: órgano judicial, procedimiento, resolución procesal y destinatarios. En el móvil se abre con **Ver el edicto completo**.
- 🗓️ **Días y filtros** — En una búsqueda de varios días, cada día es un botón con sus edictos («vie. 04/12 · 9 edictos»). Con el buscador de resultados y **Solo coincidencias** se filtra la lista. Las descargas recogen lo que se ve: el botón dice «Descargar TXT (9 de 115)» y **Quitar filtros** lo devuelve todo.
- 📖 **Visor del PDF firmado** — El PDF oficial de cada edicto, con las líneas de los deudores o sus CIF/DNI/NIE en amarillo. En una pantalla ancha ocupa la mitad derecha y los resultados siguen a la izquierda, para comparar; en el móvil, la pantalla entera.
- 🎯 **Trazabilidad de cada dato** — Deudor, CIF/DNI/NIE, número, fecha, resolución y objeto llevan una lupa en la tarjeta: al pulsar uno, el visor marca en naranja dónde lo dice el PDF.
- 📋 **Copiar un dato** — Junto al deudor, el CIF/DNI/NIE, el número y la fecha, un icono copia solo ese dato, listo para pegarlo en otra aplicación.
- 🔐 **CVE de cada edicto** — El código de verificación electrónica solo figura en el PDF firmado y, pasados los 4 meses de acceso libre, es lo que permite encontrar el edicto. La aplicación lo lee y lo muestra en la tarjeta, en el visor (con botón para copiarlo) y en los informes.
- 👥 **Cruce con su lista (opcional)** — Se pega o se importa (hoja de cálculo, CSV o texto) una lista de CIF/DNI/NIE y nombres. Los edictos que coinciden salen primero y dicen por qué: por CIF/DNI/NIE en cualquier formato, por el número si el control está equivocado, por el NIF parcial o por el nombre, sin tildes y en cualquier orden.
- 📑 **Informes** — En PDF, Word o Markdown, con la misma identidad que la aplicación: la búsqueda, los suplementos consultados, los avisos y cada edicto con su referencia, su CVE, el enlace al PDF firmado y la información adicional. También Excel, JSON y «Copiar el TXT».
- 🕘 **Historial** — Las 20 últimas búsquedas, en este navegador, para repetirlas con un clic. Los edictos que no estaban en la búsqueda anterior se marcan como **Nuevo**.
- 📘 **Guía de uso** — La consulta diaria en tres pasos, qué datos se muestran, las descargas, el cruce y el PDF firmado, y qué es el Tablón Edictal Judicial Único. La versión larga está en [docs/MANUAL_USUARIO.md](docs/MANUAL_USUARIO.md).
- 🌐 **Galego y castellano**.

---

## ⚖️ Cómo busca y extrae los datos

| Regla | Dónde está |
|---|---|
| Un edicto es concursal cuando su título en el BOE dice «… en procedimiento concursal número …». | [`src/lib/teju.ts`](./src/lib/teju.ts) |
| Un edicto es de Galicia si el índice del BOE lo agrupa bajo A Coruña, Lugo, Ourense o Pontevedra. Si no tiene encabezado de provincia, se mira el campo «Provincia:» del propio edicto. Una lista de ciudades gallegas, que incluye O Porriño, marca los casos dudosos como «Revisar el ámbito». | [`src/lib/teju.ts`](./src/lib/teju.ts) · [`src/lib/busqueda.ts`](./src/lib/busqueda.ts) |
| La información adicional se extrae como en la versión anterior, salvo si su regla la deja a medias, que entonces se toma el apartado entero: el apartado INFORMACIÓN ADICIONAL, o lo que sigue a «ANUNCIA» o «HAGO SABER», o el cuerpo del edicto, con la firma final. | [`src/lib/parser.ts`](./src/lib/parser.ts) |
| El deudor sale de «Identificación del concursado», de «concurso de D./Dña./la mercantil…» o de DESTINATARIOS, sin «Acreedores». Si hay varios, se recogen todos y en el TXT y el Excel van en el mismo campo, separados por «; ». | [`src/lib/parser.ts`](./src/lib/parser.ts) |
| El CIF/DNI/NIE se acepta con puntos, guiones o espacios, se valida con su letra o carácter de control y se normaliza («12.345.678-Z» → «12345678Z»). A cada deudor se le asigna el que el edicto da con su nombre y se descarta el del administrador concursal. | [`src/lib/nif.ts`](./src/lib/nif.ts) · [`src/lib/parser.ts`](./src/lib/parser.ts) |
| Los números pegados a otra palabra («00000000Ty ANA») se separan si su control es correcto. Si el edicto trae otro CIF/DNI/NIE válido y no se sabe de quién es, los datos se marcan como dudosos; si es otro número del mismo deudor, como un NIE anterior, se avisa con ese número. | [`src/lib/nif.ts`](./src/lib/nif.ts) · [`src/lib/parser.ts`](./src/lib/parser.ts) |
| Si solo hay uno con el control equivocado, se da con aviso y sin corregir. | [`src/lib/parser.ts`](./src/lib/parser.ts) |
| El deudor detectado se compara con el que nombra DESTINATARIOS. Si no coinciden, los datos se marcan como dudosos. | [`src/lib/parser.ts`](./src/lib/parser.ts) |
| Los avisos se redactan en un solo sitio y salen iguales en la tarjeta y en todas las descargas. | [`src/lib/avisos.ts`](./src/lib/avisos.ts) |
| Los datos dudosos no van a los campos del TXT, del Excel ni de los informes. Si la información adicional falta, no contiene el nombre y el número detectados o hay dudas, las descargas añaden los demás apartados del edicto. | [`src/lib/apartados.ts`](./src/lib/apartados.ts) · [`src/lib/deudores.ts`](./src/lib/deudores.ts) |
| La resolución procesal y el objeto de la publicación edictal se copian tal cual del edicto: la aplicación no deduce qué ha pasado en el concurso. | [`src/lib/parser.ts`](./src/lib/parser.ts) |
| Los edictos solo son libremente accesibles durante 4 meses; después se consultan con su CVE. | [Preguntas frecuentes del TEJU (BOE)](https://www.boe.es/edictos_judiciales/preguntas_frecuentes.php) |
| «Hoy» es siempre la fecha de España, esté donde esté el servidor. | [`src/lib/boe.ts`](./src/lib/boe.ts) |

Las pruebas de paridad comparan la extracción con la de la versión anterior sobre edictos reales, que se guardan fuera del control de versiones porque llevan datos personales. Las pruebas del repositorio usan edictos inventados con la misma estructura que los del BOE.

El análisis de lo que publica el Tablón sobre procedimientos concursales, del que salen estas reglas y los textos de la aplicación, está en [`docs/ANALISIS_TEJU.md`](./docs/ANALISIS_TEJU.md).

### 🚩 Lo que hay que comprobar a mano

> [!WARNING]
> El deudor y su CIF/DNI/NIE se leen de un texto que cada juzgado escribe a su manera. La aplicación avisa cuando duda, pero **también puede equivocarse sin avisar**. Compruebe siempre el edicto antes de actuar.

En los 1.604 edictos de Galicia publicados entre el 19/08 y el 19/12/2026:

| Situación | Edictos | Qué hace la aplicación | Qué debe hacer la persona |
|---|---|---|---|
| Datos dudosos | 54 (3 %) | Los avisa en la tarjeta y en las descargas, y no los pone en los campos del TXT, del Excel ni de los informes | Leer el edicto completo |
| De ellos, sin nombre del deudor | 14 | Remite al Registro Público Concursal | Consultarlo, o preguntar al juzgado |
| La información adicional no basta por sí sola | 144 (9 %) | Lo avisa y añade a las descargas el texto completo | Leer el texto que va debajo |
| Sin un CIF/DNI/NIE válido de algún deudor | 343 (21 %) | Lo avisa en la tarjeta y en las descargas; «Mi lista» cruza también por nombre y por número parcial | Buscar por el nombre y confirmar que es la misma persona o empresa |

Como los errores que nadie ha previsto no avisan, conviene que una persona lea unos 20 edictos al azar cada mes y los compare con la tarjeta.

---

## 🗓️ Fuentes de los datos y comprobación del filtro

Todo sale del BOE en el momento de la búsqueda:

| Qué | Dirección |
|---|---|
| Índice del suplemento de un día | `https://www.boe.es/boe_j/dias/AAAA/MM/DD/index.php?l=J` |
| El mismo, si ese día hubo también un BOE extraordinario | `https://www.boe.es/boe_j/dias/AAAA/MM/DD/index.php?d=NÚMERO&l=J` |
| Último suplemento publicado | `https://www.boe.es/diario_boe/ultimo.php?l=J` |
| Texto del edicto | `https://www.boe.es/diario_boe/txt.php?id=BOE-J-…` |
| PDF firmado del edicto (y su CVE) | `https://www.boe.es/boe_j/dias/AAAA/MM/DD/edi.php?id=BOE-J-…` |

**Comprobación del ámbito Galicia.** Se recorrieron los 106 suplementos libremente accesibles entre el 19/08 y el 19/12/2026, incluidos los de 6 días con BOE extraordinario: 36.724 edictos concursales en toda España, 1.604 de ellos de Galicia según el encabezado de provincia del BOE. La regla de la versión anterior (una lista de siete ciudades en el título) encontraba 1.602; se le escapaban uno de O Porriño y otro de Noia, que el filtro nuevo incluye. Ninguno de fuera de Galicia entraba por error.

> [!IMPORTANT]
> **Si el BOE cambia su página.** Si el índice de un día ya no tiene la forma esperada, la aplicación no da el día por vacío: lo muestra como «el BOE ha cambiado su página: avise al responsable de la aplicación». Si lo que cambia es la página de los edictos (no se reconocen los apartados de más del 10 %, o falta el deudor en más del 30 %), sale un aviso rojo sobre los resultados y el TXT lleva todo el texto que se haya podido leer. Es el momento de revisar `src/lib/teju.ts` y `src/lib/parser.ts` y ejecutar `npm test`.

---

## 📖 El PDF firmado y el CVE

El BOE no deja mostrar sus PDF dentro de otra web ni leerlos desde el navegador, así que el visor los pide a la función `api/pdf`, que los descarga del BOE y los entrega tal cual. El visor usa **pdf.js**, que se carga solo al abrirlo, y marca las líneas buscando el texto en cada página.

El **CVE** (código de verificación electrónica, «BOE-J-2026-» seguido de 40 cifras y letras) no es la referencia BOE-J y no aparece en la página HTML del edicto: solo en el PDF firmado, en su margen y en sus metadatos. La función `api/cve` lo lee de esos metadatos. En búsquedas de hasta 40 edictos se lee al terminar; en las mayores, al abrir el visor o al generar un informe, para no descargar cientos de PDF.

Las funciones del servidor (`api/teju`, `api/edicto`, `api/pdf` y `api/cve`):

- solo aceptan una referencia con la forma `BOE-J-AAAA-NNNNNN` y una fecha de los últimos 4 meses, no posterior a hoy: no sirven para leer otra cosa;
- no guardan nada ni registran consultas;
- dejan que la red de Vercel guarde una copia de lo ya publicado durante una semana como mucho, para que la segunda consulta de un día sea inmediata. Lo de hoy se guarda solo unos minutos.

---

## 🏗️ Arquitectura

```
monitor-boe/
├── api/                        # Funciones de Vercel (pasarela al BOE, sin datos guardados)
│   ├── teju.ts                 # Edictos concursales de un día, con su provincia
│   ├── edicto.ts               # Datos de un edicto
│   ├── pdf.ts                  # PDF firmado, para el visor
│   └── cve.ts                  # CVE del PDF firmado
├── public/                     # Icono, logotipo e imagen para compartir
├── scripts/
│   ├── generar-referencias.py  # Valores de referencia con la versión anterior y edictos de prueba
│   └── referencia_v1.py        # Funciones de extracción de la versión anterior, sin cambios
├── docs/
│   ├── MANUAL_USUARIO.md       # Manual completo
│   ├── capturas/               # Capturas del README (con edictos inventados)
│   └── ANALISIS_TEJU.md        # Qué publica el Tablón sobre procedimientos concursales
└── src/
    ├── App.tsx                 # Cabecera, bienvenida, búsqueda, resultados, descargas y pie
    ├── marca/                  # Identidad: logotipo, colores, pie y textos propios
    ├── components/
    │   ├── BuscarEdictos.tsx   # Ámbito, fechas y botón de búsqueda
    │   ├── TarjetaEdicto.tsx   # Datos (ver en el PDF y copiar), información adicional y resto del edicto
    │   ├── VisorEdicto.tsx     # PDF firmado con las líneas marcadas y el CVE
    │   ├── ListaVigilancia.tsx · HistorialConsultas.tsx · GuiaUso.tsx
    │   └── MenuDescargar.tsx · Paginacion.tsx · Segmentado.tsx · Ventana.tsx · Ayuda.tsx
    ├── servidor/http.ts        # Lectura del BOE, validación y caché de las funciones
    └── lib/
        ├── boe.ts              # Fechas, direcciones del BOE y tipos
        ├── teju.ts             # Índice del día y filtro de ámbito
        ├── parser.ts · deudores.ts · nif.ts · apartados.ts   # Extracción y validación de los datos del edicto
        ├── busqueda.ts         # Búsqueda en el navegador, ocho edictos a la vez
        ├── txt.ts · excel.ts · informe.ts      # TXT, Excel, JSON e informe
        ├── pdfExporter.ts · docxExporter.ts · marca.ts   # Informe en PDF y Word
        ├── vigilancia.ts       # Cruce con la lista de deudores
        ├── trazas.ts · resaltar.ts   # Marcas en el PDF y en el texto
        ├── ordenar.ts          # Puntos, importes y párrafos de la información adicional
        ├── paginar.ts          # Reparto de los resultados en páginas
        ├── historial.ts · i18n.ts · version.ts
        ├── __fixtures__/       # Edictos inventados e índices del BOE reducidos a los títulos
        └── *.test.ts           # Pruebas
```

---

## 🛠️ Stack tecnológico

| Tecnología | Uso |
|---|---|
| React 19 + TypeScript 5 | Interfaz |
| Vite 6 | Desarrollo y compilación; en desarrollo sirve también las funciones de `api/` |
| Tailwind CSS 4 | Estilos (los mismos que la Calculadora de plazos LCSP) |
| Radix UI Dialog · lucide-react | Ventanas e iconos |
| Funciones de Vercel · node-html-parser | Pasarela al BOE y lectura de sus páginas |
| pdf.js | Visor del PDF firmado (se carga solo al abrirlo) |
| jsPDF · docx · marked | Informe en PDF y Word |
| read-excel-file · write-excel-file | Importar la lista y exportar a Excel |
| Vitest | Pruebas del filtro, la extracción, el TXT y el cruce |

---

## ⚡ Instalación y puesta en marcha

### Prerrequisitos

- Node.js 20 o superior
- npm 10 o superior
- Python 3.10 o superior con `requests` y `beautifulsoup4`, solo para regenerar los valores de referencia

### Pasos

```bash
git clone https://github.com/ariaslombardero/Monitor-BOE.git
cd Monitor-BOE
npm install
npm run dev        # http://127.0.0.1:3004 (con las funciones de api/)
```

Otros comandos:

```bash
npm test               # pruebas
npm run build          # versión de producción en dist/
npm run referencias    # valores de referencia de la versión anterior (descarga edictos reales a pruebas/, fuera del control de versiones)
```

### Despliegue en Vercel

Es una aplicación Vite con funciones en `api/`: Vercel detecta las dos cosas sin configuración adicional (`npm run build`, carpeta `dist`). `vercel.json` solo fija la región de las funciones (París, `cdg1`, la más cercana al BOE), su tiempo máximo y unas cabeceras de seguridad. No hace falta ninguna variable de entorno.

---

## 📄 Uso

1. **Ámbito.** Deja **Galicia** o elige **Provincia de Lugo** o **Toda España**.
2. **Fechas.** **Último publicado** para la consulta diaria; **Desde mi última consulta** si han pasado varios días.
3. **Buscar.** Pulsa **Buscar edictos**: los resultados aparecen según llegan.
4. **Descargar y comprobar.** Pulsa **Descargar TXT** o elige otro formato en **Más**. Para comprobar un caso, lee la información adicional y pulsa el dato con la lupa para verlo en el PDF firmado.

<table>
<tr>
<td width="50%"><img src="./docs/capturas/guia.png" alt="Guía de uso con la consulta diaria en tres pasos" /><br/><sub><b>Guía de uso</b>: la consulta diaria en tres pasos y qué hace la aplicación.</sub></td>
<td width="50%"><img src="./docs/capturas/visor.png" alt="Vista dividida: la tarjeta del edicto a la izquierda y su PDF firmado a la derecha, con el CIF/DNI/NIE marcado en naranja" /><br/><sub><b>Vista dividida</b>: al pulsar el CIF/DNI/NIE, el PDF firmado lo marca en naranja; el deudor, en amarillo.</sub></td>
</tr>
<tr>
<td width="50%"><img src="./docs/capturas/resultados.png" alt="Resultados de tres suplementos con el martes 22/12 elegido y un CIF/DNI/NIE con la letra de control equivocada" /><br/><sub><b>Resultados</b>: cinco días de Galicia con uno elegido; el TXT descarga solo esos 5 edictos.</sub></td>
<td width="50%"><img src="./docs/capturas/descargas.png" alt="Menú Más con los informes en PDF, Word y Markdown, Excel, JSON y Copiar el TXT" /><br/><sub><b>Descargas</b>: el TXT de siempre y, en «Más», el informe en PDF, Word o Markdown, Excel y JSON.</sub></td>
</tr>
</table>

Todos los edictos que se ven en las capturas, en la animación y en el vídeo son inventados: nombres, CIF/DNI/NIE, referencias y PDF.

La guía de la propia aplicación y el [manual de usuario](./docs/MANUAL_USUARIO.md) lo explican con ejemplos.

---

## 🤝 Contribuciones

Las contribuciones son bienvenidas. Si detectas un edicto mal leído (un deudor o un CIF/DNI/NIE que no se detecta, o un edicto gallego que no aparece), abre un *Issue* con la referencia BOE-J y la fecha del edicto, sin copiar sus datos personales, o envía un *Pull Request*.

---

## 📜 Licencia

El código está bajo la Licencia **MIT**. Consulta el archivo [LICENSE](./LICENSE).

El repositorio no incluye edictos reales: los de las pruebas son inventados, y los índices de prueba son páginas del BOE reducidas a los títulos de los edictos, que no llevan datos personales.

---

## 👨‍💻 Autor

**Jose Antonio Arias Lombardero**
*Experto en Inteligencia Artificial aplicada al sector público, innovación, contratación y fondos europeos.*

Esta aplicación forma parte de un portfolio de soluciones tecnológicas conceptualizadas, desarrolladas y desplegadas en entornos cloud para su aplicación en el sector público. Mi objetivo es demostrar cómo el uso estratégico de modelos avanzados de IA (Vibe Coding) puede escalar radicalmente la digitalización, la operatividad y la alfabetización tecnológica de la Administración.

🔗 [Consulta mi portfolio completo de aplicaciones y trayectoria profesional](https://ariaslombardero.es/)
