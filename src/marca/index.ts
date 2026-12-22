// Marca de la aplicación: todo lo que cambia con la identidad (logotipo, colores, enlaces y textos) está en esta
// carpeta. Los colores de la pantalla, en marca.css; el pie de página, en Pie.tsx; el identificador con el que se
// pide al BOE, en agente.ts. El icono y los metadatos, en index.html.

type PorIdioma = Record<'castellano' | 'gallego', string>;

export const MARCA = {
  /** Nombre corto: cierre de los informes y el texto que sale si no se puede cargar el logotipo. */
  nombre: 'Arias Lombardero',
  enlace: 'https://ariaslombardero.es/',
  logo: '/brand/logo.svg',
  logoAlt: 'Arias Lombardero · Aplicaciones',
  logoDescripcion: 'Arias Lombardero · Aplicaciones',
  /** Alto del logotipo en la cabecera (estrecho y ancho). */
  logoClase: 'h-[18px] @min-[40rem]:h-[34px]',
  /** Lo que acompaña al nombre del Tablón bajo el título. */
  subtitulo: { castellano: 'Proyecto personal · Demo pública', gallego: 'Proxecto persoal · Demo pública' } as PorIdioma,
  /** Lo que acompaña al nombre de la aplicación en el título de la pestaña. */
  tituloPestana: { castellano: 'Arias Lombardero', gallego: 'Arias Lombardero' } as PorIdioma,
  /** Autoría en las propiedades del PDF y del Word. */
  autorPdf: 'Arias Lombardero',
  autorWord: 'Arias Lombardero',
  /** Colores del PDF y del Word (hexadecimal sin #). */
  documento: {
    oscuro: '1E3A8A', // banda de título, títulos y cabeceras de tabla
    acento: '1D4ED8', // filetes y enlaces
    suave: 'DBEAFE', // texto secundario sobre la banda
  },
};
