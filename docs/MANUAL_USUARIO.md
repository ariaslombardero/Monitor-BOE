# Manual de usuario — Monitor de edictos concursales del BOE (versión 2.0)

Guía para el personal de la Diputación de Lugo que consulta los procedimientos concursales publicados en el BOE:

- quien no conoce el Tablón Edictal Judicial Único y lo usa por primera vez;
- el personal administrativo que hace la consulta diaria y cruza el TXT con la base de deudores de Recaudación;
- el personal técnico que comprueba cada caso y deja constancia en el expediente.

La aplicación **busca y ordena** lo que publica el BOE; **la decisión sobre cada caso es de quien lo tramita**. El texto oficial es siempre el del BOE.

No necesita usuario ni contraseña. La interfaz está en galego y castellano: el selector está arriba a la derecha. La aplicación recuerda el idioma y el ámbito elegidos.

Los ejemplos de este manual (nombres, números y referencias) son inventados.

Si tiene prisa, empiece por el [apartado 9, «Recetas por tarea»](#9-recetas-por-tarea): son los pasos exactos para las tareas más habituales.

---

## 1. Cómo está organizada la pantalla

De arriba abajo:

- **Cabecera**, siempre visible: el logotipo de MencIA, **Mi lista** (el cruce con su lista de deudores, apartado 6), **Historial** (apartado 8) y el idioma.
- **¿Qué hace esta aplicación?**: una frase que la explica y el botón **Guía de uso**, con la versión corta de este manual.
- **Qué buscar**: el ámbito, las fechas y el botón **Buscar edictos** (apartado 2).
- **Resultados**: el resumen de la búsqueda, la barra de descargas y una tarjeta por edicto (apartados 3 y 4). El resumen y la barra se quedan fijos arriba al bajar por la lista.

Los botones **«?»** pequeños abren una explicación corta; se cierran al pulsar fuera o con Escape.

La aplicación **no busca sola ni avisa**: cada búsqueda empieza al pulsar **Buscar edictos**.

---

## 2. Qué buscar

### Ámbito

- **Galicia** (por defecto): los edictos que el BOE publica bajo las provincias de A Coruña, Lugo, Ourense y Pontevedra, sea cual sea el juzgado que los emite. Entran todos los partidos judiciales, también los que no son capital de provincia (por ejemplo, O Porriño).
- **Provincia de Lugo**: solo los publicados bajo Lugo.
- **Toda España**: sin filtro de provincia. Un día normal tiene cientos de edictos concursales, así que tarda más.

Si el título de un edicto apunta a una ciudad gallega pero el BOE lo agrupa en otra provincia, el edicto aparece igualmente con el aviso **«Revisar el ámbito»**. No se pierde ninguno en silencio.

### Fechas

| Opción | Qué consulta |
|---|---|
| **Último publicado** (por defecto) | El último suplemento del Tablón Edictal Judicial Único publicado por el BOE. Si hoy todavía no hay suplemento, el del último día que lo hubo. Si el último no tiene edictos del ámbito elegido (en Galicia pasa casi todos los sábados), la aplicación retrocede hasta el último día que los tenga, lo dice en los resultados y enseña qué días ha leído. |
| **Un día** | Un día concreto de los últimos 4 meses. |
| **Desde – hasta** | Varios días seguidos, hasta un mes (31 días). |
| **Desde mi última consulta** | Del día siguiente al último suplemento consultado en este navegador hasta hoy. Debajo dice qué días va a consultar. Si un día no se pudo leer, o la búsqueda se canceló, vuelve a pedirlo la próxima vez. Si nunca se buscó en este navegador, busca el último publicado. |

**El límite de 4 meses.** El BOE ofrece libremente los edictos del Tablón durante 4 meses. Si elige una fecha anterior, la aplicación lo avisa y no deja buscar: esos edictos solo se consultan en el BOE con su código de verificación electrónica (CVE, apartado 5).

**Los días sin suplemento.** No todos los días hay suplemento (por ejemplo, muchos domingos). Esos días aparecen en el resumen como «sin suplemento del Tablón Edictal Judicial Único»: no es un error ni significa que no haya concursos.

### Buscar y cancelar

**Buscar edictos** baja la página hasta los resultados, que aparecen según llegan. Mientras busca, el botón **Cancelar** detiene la búsqueda. Si cancela, la aplicación avisa de cuántos edictos se han leído: los demás salen sin datos en las descargas.

### Empezar otra búsqueda

**Nueva búsqueda**, en la barra de resultados, vacía la pantalla y vuelve arriba: quita los resultados y los filtros, cierra el PDF y deja **Último publicado** con el mismo ámbito. Si la búsqueda había terminado, queda en el **Historial** (apartado 8). También puede cambiar el ámbito o las fechas y pulsar **Buscar edictos** sin vaciar antes.

---

## 3. Los resultados

### El resumen

- **«115 edictos encontrados (Galicia) de 2903 edictos concursales totales»**: los del ámbito y, para comparar, todos los concursales de esas fechas en España.
- El tiempo que ha tardado y, mientras busca, la barra **«Leídos 21 de 115»**.
- Si usa **Mi lista**, cuántos coinciden con ella.
- Cuántos edictos **hay que leer completos**, con la casilla para ver solo esos, y cuántos van **sin CIF/DNI/NIE completo** (apartado 4).
- Un aviso en rojo si **puede que el BOE haya cambiado el formato** de los edictos. No use esos datos sin comprobarlos uno a uno y avise al responsable de la aplicación.
- Avisos en ámbar, solo cuando hacen falta: búsqueda cancelada, o edictos que el BOE no ha servido en ese momento («No se pudieron leer 2 edictos en el BOE…»). En ese caso, vuelva a buscar.

### Los días

En una búsqueda de un día se ve la fecha y el número del BOE. En una de varios días, una fila de botones, uno por día, con los edictos de cada uno:

- **Todos · 115** muestra todos.
- Pulse un día (**vie. 04/12 · 9 edictos**) para ver solo los de ese día. Vuelva a pulsarlo, o pulse **Todos**, para verlos todos.
- Los días sin suplemento o sin edictos del ámbito aparecen atenuados y no se pueden pulsar.

### Buscar en los resultados

La casilla **«Buscar en los resultados»** filtra por cualquier texto del edicto: nombre, CIF/DNI/NIE (con o sin puntos y guiones), número de concurso, referencia o información adicional. Las palabras encontradas se resaltan en la tarjeta.

Con un filtro activo (un día, un texto o **Solo coincidencias**), la barra dice **«Se muestran 9 de 115»** y el botón **Quitar filtros** vuelve a mostrarlo todo.

### Las páginas

Con más de 20 edictos, los resultados se reparten en páginas de 20:

- **Al final de la lista** están los números de página: pulse uno para ir a él, o **Anterior** y **Siguiente**. La página en la que está sale en oscuro. Si hay muchas, se ven la primera, la última y las cercanas («1 … 4 5 6 … 24»).
- **En la barra de arriba**, siempre a la vista, las flechas pasan de página y el número abre una lista para ir a cualquiera («3 de 24»).
- Encima de la primera tarjeta se lee qué edictos se ven («Edictos 41–60 de 480»).
- **Las descargas, los filtros y «Buscar en los resultados» abarcan todas las páginas**, no solo la que se ve.
- Al cambiar de página se cierra el PDF que estuviera abierto, para no leerlo junto a las tarjetas de otros deudores.

### Orden

Los edictos van en el orden en que los publica el BOE, día a día. Si usa **Mi lista**, los que coinciden van primero.

---

## 4. La tarjeta de cada edicto

De arriba abajo:

- **Título**, igual que en el BOE («A CORUÑA. Edicto de 3 de diciembre de 2026 en procedimiento concursal número 9001/2026.»), con **Nuevo** si el edicto no estaba en su búsqueda anterior.
- La provincia, la **fecha del BOE**, la **referencia** (BOE-J-…) y el **CVE**, cuando ya se ha leído.
- **Deudor y CIF/DNI/NIE**. Cada dato es un botón con dos partes: la **lupa** lo busca en el PDF firmado (apartado 5) y el **icono gris** lo copia. Si el concurso es de varias personas o empresas, aparecen todas, cada una con su CIF/DNI/NIE.
- **El edicto, en el mismo orden que el PDF firmado**: órgano judicial, procedimiento, resolución procesal y, si los hay, destinatarios. El número y la fecha, que también se copian, y la resolución y el objeto de la publicación edictal (por ejemplo, «Auto» y «Notificación») se pulsan en su apartado para verlos en el PDF.
- **Información adicional**, siempre visible cuando el edicto la trae: es con lo que se comprueba el caso. Si es larga, **Seguir leyendo** la muestra entera. Para leerla mejor, la aplicación separa los puntos numerados, los importes y los párrafos, sin cambiar las palabras del juzgado. El CIF/DNI/NIE y el texto buscado van resaltados; los deudores, los importes y los plazos en días, en negrita; las direcciones web se pueden pulsar. Unos pocos edictos no traen este apartado: la tarjeta muestra entonces el edicto completo y una nota que lo indica. Léalo entero, sobre todo DESTINATARIOS, porque algún juzgado escribe ahí la resolución.
- **Botones**: **Ver PDF firmado** (apartado 5), **Copiar** y **Ver en el BOE**.

### Cómo se obtienen el deudor y el CIF/DNI/NIE

El BOE no los publica en campos separados: la aplicación los busca en el texto del edicto.

- El **deudor** sale de «Identificación del concursado», de frases como «concurso de D./Dña./la mercantil …» o del apartado DESTINATARIOS.
- **Varios deudores**: en el concurso de un matrimonio o de varias sociedades se recogen todos, y a cada uno se le pone el CIF/DNI/NIE que el edicto da con su nombre. Si el edicto no da el de alguno, sale «—».
- El **CIF/DNI/NIE** solo se da si su letra o carácter de control es correcto. Se descarta el del administrador concursal cuando el texto lo presenta como tal.
- **Edictos que hay que leer completos**: la tarjeta avisa en naranja, «Lea el edicto completo antes de usar estos datos», y dice el motivo. Encima de los resultados se indica cuántos hay y **Solo los que hay que leer completos** los deja solos en la lista. Los motivos pueden ser dos:
  - **Los datos son dudosos**: no se detecta el nombre del deudor, puede haber más de uno, hay un CIF/DNI/NIE que no se sabe de quién es, DESTINATARIOS nombra a otra persona o empresa, o la letra o el carácter de control no corresponde al número. Junto a «Deudor» y «CIF/DNI/NIE» aparece la marca **dudoso** y en las descargas esos datos salen como «(ver texto completo del edicto)», para que nadie copie un dato equivocado.
  - **La información adicional no basta**: no existe, o no da el nombre o el número del deudor, que están en otro apartado.
- **La detección puede fallar también sin aviso**: compruebe siempre los datos en el edicto antes de pasarlos a su base.
- **Sin número**: si hay nombre pero falta un CIF/DNI/NIE completo, la tarjeta y las descargas lo avisan: «Sin CIF/DNI/NIE completo. Búsquelo por el nombre y confirme que es la misma persona o empresa». Dos personas pueden llamarse igual: antes de anotarlo, compare el domicilio u otro dato del edicto.
- **Otro número del mismo deudor**: si el edicto da también, por ejemplo, su NIE anterior («NIF 00000000T (antes NIE X0000000T)»), la tarjeta y las descargas lo avisan con ese número. Búsquelo por los dos: en su base puede figurar con cualquiera de ellos.
- **Si no se detecta**, la tarjeta dice «no detectado: lea el edicto completo» y el TXT, «(ver texto completo del edicto)».
- **CIF/DNI/NIE parcial**: algunos juzgados publican el DNI con cifras tapadas («12XXXX78Z»). Se muestra como «parcial».
- **Letra de control equivocada**: si el edicto publica un CIF/DNI/NIE cuya letra no corresponde al número, se muestra en ámbar con el aviso «La letra no corresponde al número: compruébelo en el PDF». **No se corrige**, porque el error puede estar en la letra o en el número. En el TXT y en el Excel sale «(ver texto completo del edicto)», y el número se lee en la información adicional tal como lo publica el juzgado.

### El resto del edicto

La tarjeta muestra el edicto entero, sin cambiar sus palabras. Va en el orden en que lo publica el BOE, para compararlo con el PDF firmado: ÓRGANO JUDICIAL, PROCEDIMIENTO, RESOLUCIÓN PROCESAL, DESTINATARIOS, si los hay, e INFORMACIÓN ADICIONAL. En el móvil, los primeros apartados se abren con **Ver el edicto completo** y, mientras están cerrados, el número, la fecha, la resolución y el objeto se ven en la cabecera.

### Copiar

**Un solo dato.** El icono gris que hay a la derecha del deudor, el CIF/DNI/NIE, el número y la fecha copia solo ese dato, listo para pegarlo en su base de datos. Si lleva la marca **dudoso**, lea antes el edicto. El CIF/DNI/NIE se copia sin puntos ni guiones («12345678Z»). Al copiar, el icono cambia un momento a una marca verde con el aviso «Copiado».

**El edicto.** El botón **Copiar**, al pie de la tarjeta, copia al portapapeles el título, el enlace, los deudores con su CIF/DNI/NIE, el número de concurso, los avisos y la información adicional, para pegarlos en un correo o una nota.

---

## 5. El PDF firmado y la trazabilidad

### El visor

**Ver PDF firmado** abre el PDF firmado que publica el BOE, que es el documento oficial del edicto:

- En una pantalla ancha ocupa la **mitad derecha** y los resultados siguen a la izquierda, para comparar. Cada mitad tiene su propia barra de desplazamiento. La tarjeta abierta se recuadra en naranja.
- En el móvil ocupa toda la pantalla.
- En **amarillo**, las líneas con los deudores o sus CIF/DNI/NIE.
- Arriba, la fecha, la referencia, el **CVE** con un botón para copiarlo, **PDF** para descargarlo y **BOE** para abrirlo en el BOE.
- Se cierra con la **X** o con Escape.

### Ver dónde lo dice el PDF

Los datos de la tarjeta que llevan una **lupa** (deudor, CIF/DNI/NIE, número, fecha, resolución y objeto) se pueden pulsar. Al pulsar uno, el visor marca en **naranja** las líneas del PDF donde aparece y baja hasta la primera. La leyenda del visor dice qué se ha pulsado («Dónde dice «Nº concurso: 9001/2026»»). Si no lo encuentra en el PDF, lo dice para que lo busque a mano.

### El CVE

El **código de verificación electrónica** («BOE-J-2026-» seguido de 40 cifras y letras) es distinto de la referencia BOE-J. Solo figura en el PDF firmado. **Pasados los 4 meses de acceso libre, el CVE es lo que permite encontrar el edicto en el BOE**, así que conviene guardarlo con el expediente.

La aplicación lo lee del PDF:

- en búsquedas de hasta 40 edictos, al terminar la búsqueda;
- en las mayores, al abrir el visor o al generar el informe en PDF, Word o Markdown.

---

## 6. Cruce con su lista (opcional)

**Mi lista** guarda en este navegador una lista de CIF/DNI/NIE y nombres de su base de deudores. Los edictos que coinciden salen primero y marcados.

### Cómo cargar la lista

- **Pegar**: un deudor por línea, con el CIF/DNI/NIE, el nombre o los dos, separados por punto y coma, tabulador o coma. Vale lo que se copia de una hoja de cálculo.
- **Importar archivo**: una hoja de cálculo (.xlsx), un CSV, un TSV o un TXT.
- La fila de cabecera («NIF;Nombre») se ignora.
- **Guardar lista** la activa. El contador de la cabecera dice cuántas entradas tiene.

### Cómo coincide

- **Por CIF/DNI/NIE**, en cualquier formato: «12.345.678-Z», «12345678z» y «12345678Z» son el mismo.
- **Por el número**, cuando el edicto publica el CIF/DNI/NIE con la letra de control equivocada.
- **Por el CIF/DNI/NIE parcial** que publican algunos juzgados («12XXXX78Z»).
- **Por el nombre**, sin tildes y en cualquier orden («PROBA SOUTO, ANA» = «Ana Proba Souto»), sin tener en cuenta la forma social (S.L., S.A.…).

Cada coincidencia dice por qué coincide y con qué línea de su lista. **Compruebe siempre el edicto antes de actuar**: una coincidencia por nombre puede ser otra persona.

**Solo coincidencias** deja solo los edictos que coinciden.

### Privacidad de la lista

La lista **no sale del navegador**: no se envía a ningún servidor y el cruce se hace en su equipo. **Borrar lista** la elimina. Si usa un equipo compartido, bórrela al terminar.

---

## 7. Descargar

Las descargas recogen **lo que se ve**. Si hay un filtro, el botón principal lo dice (**«Descargar TXT (9 de 115)»**) y el informe indica qué filtro tenía. **Quitar filtros** vuelve a dejarlo todo.

### El TXT

**Descargar TXT** es el botón principal: el informe de siempre para cruzarlo con la base de deudores.

- Se llama igual que antes: `boe_concursal_report_AAAAMMDD_HHMMSS.txt`.
- Tiene el mismo formato: una cabecera con la fecha de extracción, la fecha del tablón («del 04/12/2026 al 14/12/2026» si son varios días), el número de documentos y el tiempo, y un bloque «DOCUMENTO 001» por edicto con título, enlace, deudor, CIF/DNI/NIE, número de concurso, fecha del auto y la **información adicional completa**.
- Si la información adicional **no basta para identificar al deudor**, debajo va el edicto entero. Pasa en uno de cada diez edictos de Galicia: no hay información adicional, el nombre o el número están en otro apartado, o los datos son dudosos.
- Los **avisos** son líneas que empiezan por **«⚠️ AVISO:»**; búsquelas con esa palabra. En la cabecera van los de todo el fichero: cuántos edictos hay que leer completos, cuántos no traen el número y, si no está todo, por qué (un filtro, un día que no se pudo consultar o una búsqueda cancelada). En cada edicto van justo debajo de sus datos:

  ```
  📋 Deudor: ANA PROBA SOUTO
  📋 Cif dni nie: (ver texto completo del edicto)
  📋 Numero concurso: 9001/2026
  📋 Fecha auto: 25/11/2026
  ⚠️ AVISO: lea el edicto completo antes de usar estos datos. No trae el apartado de información adicional.
  ⚠️ AVISO: sin CIF/DNI/NIE completo. Búsquelo por el nombre y confirme que es la misma persona o empresa.

  📝 INFORMACIÓN ADICIONAL:
  (El edicto no trae este apartado: lea el texto completo, debajo.)

  📝 TEXTO COMPLETO DEL EDICTO:
  ÓRGANO JUDICIAL:
  …
  ```

- Si un edicto tiene varios deudores, van en el mismo campo separados por «; », y sus CIF/DNI/NIE igual y en el mismo orden: «Deudor: ANA PROBA; XOÁN FICTICIO» y «Cif dni nie: 00000000T; 11111111H». El Excel los pone de la misma forma.
- Si el BOE no ha servido un edicto, su bloque dice «⚠️ AVISO: no se ha podido leer este edicto. Ábralo en el BOE».
- Lo que no se ha podido detectar, o es dudoso, dice «(ver texto completo del edicto)».

### El menú «Más»

Todas las descargas llevan los mismos avisos que la pantalla.

| Opción | Para qué |
|---|---|
| **Informe en PDF** | La búsqueda, los suplementos consultados con su enlace al BOE, los avisos y cada edicto con su referencia, su CVE, el enlace al PDF firmado y la información adicional. En cada edicto, la fila **Aviso** va antes del deudor. Para el expediente. |
| **Informe en Word** | El mismo informe, para editarlo. |
| **Informe en Markdown** | El mismo informe en texto con formato, para otras herramientas. |
| **Excel** | Una fila por edicto, con provincia, órgano, resolución, objeto de la publicación y coincidencias, para filtrar y ordenar. La columna **Avisos**, en naranja, va antes del deudor, y la segunda hoja, «Avisos», lleva los de todo el fichero. |
| **JSON** | Los mismos datos para otro programa, con los avisos en «avisos». A diferencia de las demás descargas, lleva el deudor detectado aunque sea dudoso: quien lo use debe tener en cuenta «avisos» y «dudas». |
| **Copiar el TXT** | El TXT al portapapeles, para pegarlo en un correo o en otra aplicación. |

Antes de generar un informe, la aplicación lee los CVE que falten. Si el informe va a tener más de 60 edictos, pregunta antes, porque tendrá muchas páginas.

---

## 8. Historial

**Historial** guarda las 20 últimas búsquedas de este navegador: el ámbito, las fechas, cuándo se hicieron, cuántos edictos salieron y cuántos coincidían con su lista. Pulse una para repetirla: la aplicación vuelve a leer el BOE, así que los resultados y las descargas son siempre de ese momento.

El historial no guarda edictos ni datos personales. **Borrar historial** lo vacía.

La aplicación también recuerda qué edictos ha visto, para marcar como **Nuevo** los que no estaban en su búsqueda anterior.

---

## 9. Recetas por tarea

### La consulta diaria (personal administrativo)

1. Deje **Galicia** y **Último publicado** y pulse **Buscar edictos**.
2. Cuando termine, pulse **Descargar TXT**.
3. Lea primero los avisos de la cabecera: dicen cuántos edictos hay que leer completos y si falta alguno.
4. Busque a cada deudor en la base de datos **por CIF/DNI/NIE y también por nombre**. Si solo coincide el nombre, confirme que es la misma persona o empresa.
5. Antes de anotar los datos de un edicto, mire si lleva **«⚠️ AVISO:»** debajo. Si dice que lo lea completo, hágalo: puede haber más de un deudor. En la pantalla, **Solo los que hay que leer completos** los deja solos en la lista.

### La consulta del lunes, o después de unos días sin consultar

1. Elija **Desde mi última consulta**. Debajo verá qué días va a consultar («Se consultarán 3 días: del 12/12/2026 al 14/12/2026»).
2. Pulse **Buscar edictos** y, al terminar, **Descargar TXT**. El TXT lleva todos los días.

### Comprobar un deudor y dejar constancia (personal técnico)

1. Busque su nombre o su CIF/DNI/NIE en **Buscar en los resultados**, o cárguelo en **Mi lista**.
2. Lea la **información adicional**: dice qué ha resuelto el juzgado (declaración, conclusión, exoneración…) y los plazos.
3. Pulse el **CIF/DNI/NIE** (la parte de la lupa): el visor marca en naranja dónde lo dice el PDF firmado.
4. Descargue el PDF desde el visor y anote el **CVE**, o genere el **Informe en PDF** con el filtro puesto: lleva el CVE y el enlace de cada edicto.

### El edicto no dice quién es el deudor, o no da su número

1. Lea el edicto completo en la tarjeta y abra el **PDF firmado**.
2. Si no aparece, consulte el **Registro Público Concursal** (www.publicidadconcursal.es), al que remiten muchos edictos, con el número de concurso y el juzgado.
3. Si tampoco está ahí, pregunte al juzgado con la referencia del edicto.

No complete los datos con otro edicto solo porque tenga el mismo número de concurso: cada juzgado lleva su numeración y en una misma ciudad el número puede repetirse con deudores distintos.

### La revisión de cada mes

La aplicación no puede avisar de un error que no detecta. Una vez al mes, elija unos 20 edictos al azar, léalos enteros y compruebe que el deudor y el CIF/DNI/NIE de la tarjeta son los correctos. Si encuentra un fallo, comunique la referencia BOE-J al responsable de la aplicación.

### Revisar solo un día de una búsqueda larga

1. Pulse el día en la fila de días.
2. **Descargar TXT (n de total)** descarga solo ese día.
3. **Quitar filtros** vuelve a mostrarlo todo.

### Primera vez (sin conocimientos previos)

1. Lea la **Guía de uso** (botón negro de la bienvenida) y el [apartado 11](#11-glosario) de este manual.
2. Pulse **Buscar edictos** sin cambiar nada: verá los edictos concursales de Galicia del último suplemento publicado o, si no los tiene, del último día que los tuvo.
3. Lea la información adicional de una tarjeta y pulse **Ver PDF firmado** para ver el documento oficial.

---

## 10. Mensajes y avisos

| Mensaje | Qué significa | Qué hacer |
|---|---|---|
| «sin suplemento del Tablón Edictal Judicial Único» | Ese día el BOE no publicó suplemento. | Nada; si no hay ningún día con suplemento, pruebe **Último publicado**. |
| «más de 4 meses: ya no es libremente accesible» | La fecha es anterior al plazo de acceso libre. | Busque el edicto en el BOE con su CVE. |
| «No se encontraron documentos concursales que coincidan con los criterios de búsqueda.» | Hubo suplemento, pero sin edictos concursales en el ámbito elegido. | Nada, o amplíe el ámbito. |
| «El último suplemento, el del…, no tiene edictos concursales en el ámbito elegido… Se muestran los del…» | Con **Último publicado**, el suplemento más reciente no tenía edictos del ámbito y se ha retrocedido hasta un día que sí. | Nada. Las descargas indican el periodo leído, incluido el día sin edictos. |
| «No se pudo leer este edicto. Ábralo en el BOE.» | El BOE no lo sirvió en ese momento. | Vuelva a buscar, o use **Ver en el BOE**. |
| «Búsqueda cancelada…» | Se pulsó **Cancelar** antes de terminar. | Vuelva a buscar para completarla. |
| «Revisar el ámbito…» | El título apunta a Galicia, pero el BOE lo agrupa en otra provincia. | Compruebe el órgano judicial del edicto. |
| «La letra no corresponde al número…» | El edicto publica un CIF/DNI/NIE con el control equivocado. | Compruébelo en el PDF firmado. |
| «Lea el edicto completo antes de usar estos datos.» | La aplicación no está segura del deudor o de su CIF/DNI/NIE, o la información adicional no basta para identificarlo. Debajo dice por qué. | Lea el edicto completo. |
| «Sin CIF/DNI/NIE completo…» | El edicto no da el número de algún deudor, o lo da con cifras tapadas. | Búsquelo por el nombre y confirme que es la misma persona o empresa. |
| «El edicto da otro número que parece del mismo deudor…» | El edicto trae dos números para el deudor, por ejemplo un NIE anterior. | Búsquelo en su base por los dos. |
| «Solo se incluyen 9 de los 115 edictos encontrados…» | La descarga se hizo con un filtro puesto. | Si los necesita todos, pulse **Quitar filtros** y descargue otra vez. |
| «No se han podido consultar todos los días…» | El BOE no respondió para esas fechas, o ya no las ofrece. | Vuelva a buscar esos días. |
| «Puede que el BOE haya cambiado el formato de los edictos…» | No se reconocen los apartados de muchos edictos, o falta el deudor en muchos más de lo normal. | Compruebe cada edicto en su PDF firmado y avise al responsable de la aplicación. |
| «el BOE ha cambiado su página» | El índice del BOE ya no tiene la forma esperada. | Avise al responsable de la aplicación. |

---

## 11. Glosario

- **Tablón Edictal Judicial Único (TEJU)**: desde el 1 de junio de 2021, las resoluciones y comunicaciones procesales que por ley debían fijarse en un tablón de anuncios o publicarse en un diario oficial se publican en el «Suplemento del Tablón Edictal Judicial Único» del BOE.
- **Suplemento**: la edición diaria del Tablón. Con carácter habitual sale con cada BOE, aunque algún día puede no haberlo. Tiene dos secciones: A) edictos judiciales de carácter general y B) edictos judiciales de carácter particular.
- **Edicto concursal**: el que el BOE titula «… en procedimiento concursal número …».
- **Apartados del edicto**: ÓRGANO JUDICIAL, PROCEDIMIENTO, RESOLUCIÓN PROCESAL, DESTINATARIOS (no siempre) e INFORMACIÓN ADICIONAL.
- **Información adicional**: el texto del juzgado: qué se ha resuelto, sobre quién y con qué plazos.
- **Resolución procesal**: el tipo de resolución (Auto, Providencia, Sentencia, Diligencia…) y su fecha.
- **Objeto de la publicación edictal**: para qué se publica (Notificación, Emplazamiento…).
- **Referencia BOE-J**: el identificador del edicto en el BOE («BOE-J-2026-900001»).
- **CVE**: el código de verificación electrónica del PDF firmado. Pasados 4 meses, permite encontrar el edicto.
- **PDF firmado**: la versión oficial del edicto, firmada electrónicamente por el BOE.

---

## 12. Límites de la aplicación

- Trabaja con lo que publica el BOE: si el juzgado no publica el CIF/DNI/NIE, o lo publica mal, la aplicación no puede darlo bien.
- El deudor y el CIF/DNI/NIE se extraen del texto de forma automática. En las pruebas con edictos reales aciertan en más del 95 % de los casos, pero **cualquier dato debe comprobarse en el edicto** antes de actuar.
- **Puede equivocarse sin avisar.** Compara el deudor con el que nombra DESTINATARIOS, pero muchos edictos no lo nombran ahí y en esos no hay segunda comprobación. Por eso conviene la revisión de cada mes (apartado 9).
- **En uno de cada cinco edictos falta un CIF/DNI/NIE válido de algún deudor** (343 de los 1.604 de Galicia entre agosto y diciembre de 2026). Un cruce solo por número no los encuentra.
- **Algunos edictos no dicen quién es el deudor** (14 de esos 1.604). Ahí solo puede avisar.
- Si el BOE cambia la forma de sus edictos, la aplicación avisa y pone en el TXT todo el texto que haya podido leer, pero hay que adaptarla.
- Solo llega a los edictos de los últimos 4 meses, que son los que el BOE ofrece libremente.
- No busca sola ni avisa: cada búsqueda la empieza una persona.
- Una búsqueda de toda España con muchos días tarda: hay que leer cada edicto en el BOE.

---

## 13. Privacidad

- La aplicación no tiene base de datos ni guarda edictos: cada búsqueda lee el BOE en ese momento. El servidor solo hace de pasarela, porque el BOE no deja leer sus páginas directamente desde el navegador.
- **Mi lista**, el historial, los edictos vistos y las preferencias se guardan solo en este navegador.
- Las descargas (TXT, Excel, JSON e informes) se generan en su equipo y contienen datos personales publicados en el Tablón Edictal Judicial Único: trátelas con la misma reserva que el resto de la documentación de Recaudación.
