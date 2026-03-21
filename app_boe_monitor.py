#!/usr/bin/env python3
"""
Monitor BOE Integral - Versión que integra toda la funcionalidad en un solo archivo Streamlit
Incluye el scraper BOE y la interfaz web en una sola aplicación con mejoras avanzadas
"""

import streamlit as st
import requests
from bs4 import BeautifulSoup
import pandas as pd
from datetime import datetime, date, timedelta
import re
import time
import json
from pathlib import Path
import logging
import sys
from urllib.parse import urljoin

# Configuración de logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

class BOEConcursalMonitor:
    def __init__(self, output_dir="./output"):
        self.session = requests.Session()
        self.session.headers.update({'User-Agent': 'Mozilla/5.0'})
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.tablon_date = None
        logging.info(f"Directorio de salida: {self.output_dir}")

    def get_page(self, url):
        for attempt in range(3):
            try:
                response = self.session.get(url, timeout=30)
                response.raise_for_status()
                return response
            except requests.exceptions.RequestException as e:
                logging.error(f"Error de red en {url} (Intento {attempt + 1}): {e}")
                time.sleep(1)
        return None

    def extract_date_from_url(self, url):
        match = re.search(r'/dias/(\d{4})/(\d{2})/(\d{2})/', url)
        if match:
            year, month, day = match.groups()
            return f"{day}/{month}/{year}"
        return "No disponible"

    def find_ultimo_suplemento_link(self, base_url="https://www.boe.es/edictos_judiciales/"):
        logging.info(f"Buscando el último suplemento en: {base_url}")
        response = self.get_page(base_url)
        if not response:
            return None
        soup = BeautifulSoup(response.text, 'lxml')
        link_tag = soup.find('a', string=re.compile(r'Último suplemento del (Tablón Edictal Judicial Único|TEJU)', re.I))
        if link_tag and 'href' in link_tag.attrs:
            full_url = urljoin(base_url, link_tag['href'])
            self.tablon_date = self.extract_date_from_url(full_url)
            logging.info(f"Encontrado el enlace del último suplemento: {full_url}")
            return full_url
        logging.warning("No se encontró el enlace al 'Último suplemento'.")
        return None

    def find_concursal_documents(self, boletin_url, scope='all'):
        logging.info(f"Buscando documentos concursales en: {boletin_url} (Ámbito: {scope})")
        if not self.tablon_date:
            self.tablon_date = self.extract_date_from_url(boletin_url)
        response = self.get_page(boletin_url)
        if not response:
            return []
        soup = BeautifulSoup(response.text, 'lxml')
        docs, seen_urls = [], set()
        provincias_galicia_pattern = re.compile(r'CORUÑA|LUGO|SANTIAGO|FERROL|VIGO|OURENSE|ORENSE|PONTEVEDRA', re.IGNORECASE)
        text_pattern = re.compile(r'procedimiento\s+concursal', re.IGNORECASE)
        for p_tag in soup.find_all('p', string=text_pattern):
            titulo = p_tag.get_text(strip=True)
            if scope == 'galicia' and not provincias_galicia_pattern.search(titulo):
                continue
            enlaces_doc_div = p_tag.find_next_sibling('div', class_='enlacesDoc')
            if enlaces_doc_div:
                html_link = enlaces_doc_div.find('a', href=lambda href: href and 'txt.php' in href.lower())
                if html_link and 'href' in html_link.attrs:
                    doc_url = urljoin(boletin_url, html_link['href'])
                    if doc_url not in seen_urls:
                        docs.append({'titulo': titulo, 'url': doc_url})
                        seen_urls.add(doc_url)
        logging.info(f"Total de documentos concursales encontrados según filtro: {len(docs)}")
        return docs

    def extract_text_from_html(self, html_content):
        soup = BeautifulSoup(html_content, 'html.parser')
        main_content = soup.find('div', {'id': 'diario'}) or soup.body
        if main_content:
            return '\n'.join(line for line in main_content.get_text(separator='\n', strip=True).split('\n') if line)
        return None

    def extract_sections_from_text(self, text_content):
        if not text_content:
            return "", "", {}, ""
        start_match = re.search(r'^[A-ZÁÉÍÓÚÑ\s/()]+\.\s+Edicto\s+de', text_content, re.MULTILINE)
        end_match = re.search(r'El/La Letrado/a de la Administración de Justicia.*$', text_content, re.MULTILINE)
        cleaned_text = text_content[start_match.start():end_match.end()].strip() if start_match and end_match and start_match.start() < end_match.end() else text_content
        info = {}
        patterns = {
            'deudor': r'deudor[a]?\s+([^,\n]+)',
            'numero_concurso': r'Número:\s*(\d+/\d+)',
            'fecha_auto': r'Fecha:\s*(\d{2}/\d{2}/\d{4})',
            'cif_dni_nie': r'(NIF|CIF|DNI)[\s:]+([\w\.-]+)'
        }
        for key, pattern in patterns.items():
            match = re.search(pattern, cleaned_text, re.IGNORECASE)
            if match:
                if key == 'cif_dni_nie':
                    info[key] = match.group(2).strip()
                else:
                    info[key] = match.group(1).strip()
            else:
                info[key] = "(ver texto completo del edicto)"
        dest_match = re.search(r'Posibles acreedores.*?(?=\n[A-Z]|\Z)', cleaned_text, re.DOTALL | re.IGNORECASE)
        destinatarios = dest_match.group(0).strip() if dest_match else "No especificado"
        info_adicional = self.extract_informacion_adicional_mejorada(cleaned_text)
        return cleaned_text, destinatarios, info, info_adicional

    def extract_informacion_adicional_mejorada(self, text_content):
        """Extrae la información adicional completa y exacta tal como aparece en el edicto original"""
        
        if not text_content:
            return "Información adicional no disponible"
        
        # Limpiar saltos de línea múltiples pero mantener estructura
        text_clean = re.sub(r'\n\s*\n', '\n', text_content.strip())
        
        # 1. Buscar "INFORMACIÓN ADICIONAL" exacto y extraer TODO hasta la firma
        pattern_info_adicional = r'INFORMACIÓN\s+ADICIONAL\s*\n(.+?)(?=\n\s*(?:En\s+\w+.*?a\s+\d+|El/La\s+Letrado.*?de\s+la\s+Administración)|$)'
        match = re.search(pattern_info_adicional, text_clean, re.IGNORECASE | re.DOTALL)
        if match:
            info_text = match.group(1).strip()
            # Solo limpiar espacios múltiples en la misma línea, mantener saltos de línea
            info_text = re.sub(r'[ \t]+', ' ', info_text)
            return info_text
        
        # 2. Si no hay sección explícita, buscar después de "ANUNCIA" o "HAGO SABER"
        pattern_anuncia = r'(?:A\s*N\s*U\s*N\s*C\s*I\s*A|HAGO\s+SABER)\s*[:\s]*(.+?)(?=\n\s*(?:En\s+\w+.*?a\s+\d+|El/La\s+Letrado.*?de\s+la\s+Administración)|$)'
        match = re.search(pattern_anuncia, text_clean, re.IGNORECASE | re.DOTALL)
        if match:
            info_text = match.group(1).strip()
            info_text = re.sub(r'[ \t]+', ' ', info_text)
            return info_text
        
        # 3. Buscar el contenido principal después del edicto
        pattern_contenido = r'Edicto\s+de.*?\n(.+?)(?=\n\s*(?:En\s+\w+.*?a\s+\d+|El/La\s+Letrado.*?de\s+la\s+Administración)|$)'
        match = re.search(pattern_contenido, text_clean, re.IGNORECASE | re.DOTALL)
        if match:
            info_text = match.group(1).strip()
            # Filtrar líneas de metadatos
            lines = info_text.split('\n')
            filtered_lines = []
            skip_patterns = [
                r'^Publicado\s+en:',
                r'^Suplemento\s+del',
                r'^BOE.*núm\.',
                r'^Sección:',
                r'^Departamento:',
                r'^Referencia:',
                r'^PDF$'
            ]
            for line in lines:
                if not any(re.match(pat, line.strip(), re.IGNORECASE) for pat in skip_patterns):
                    filtered_lines.append(line)
            if filtered_lines:
                info_text = '\n'.join(filtered_lines)
                info_text = re.sub(r'[ \t]+', ' ', info_text)
                return info_text
        
        return "Información adicional no disponible"

    def process_document_content(self, doc_info):
        logging.info(f"Procesando: '{doc_info['titulo']}'")
        response = self.get_page(doc_info['url'])
        if not response:
            return None
        text = self.extract_text_from_html(response.text)
        if not text:
            return None
        text = text.replace('\r\n', '\n')
        texto_completo, destinatarios, info, info_adicional = self.extract_sections_from_text(text)
        return {
            'texto_completo': texto_completo,
            'destinatarios': destinatarios,
            'informacion_adicional': info_adicional,
            **info
        }

    def generate_txt_report(self, results, execution_time):
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        txt_file = self.output_dir / f"boe_concursal_report_{timestamp}.txt"
        content = [
            f"REPORTE DE PROCEDIMIENTOS CONCURSALES - BOE",
            "=" * 80,
            f"Fecha de extracción: {datetime.now().strftime('%d/%m/%Y %H:%M:%S')}",
            f"Fecha del Tablón Edictal Único: {self.tablon_date or 'No disponible'}",
            f"Documentos: {len(results)}",
            f"Tiempo: {execution_time}\n",
            "=" * 80
        ]
        for i, doc in enumerate(results, 1):
            content.append(f"\nDOCUMENTO {i:03d}\n" + "-" * 40)
            content.append(f"📋 Titulo: {doc.get('titulo', 'No disponible')}")
            content.append(f"📋 Url: {doc.get('url', 'No disponible')}")
            content.append(f"📋 Deudor: {doc.get('deudor', '(ver texto completo del edicto)')}")
            content.append(f"📋 Cif dni nie: {doc.get('cif_dni_nie', '(ver texto completo del edicto)')}")
            content.append(f"📋 Numero concurso: {doc.get('numero_concurso', '(ver texto completo del edicto)')}")
            content.append(f"📋 Fecha auto: {doc.get('fecha_auto', '(ver texto completo del edicto)')}")
            info_adicional = doc.get('informacion_adicional', 'Información adicional no disponible')
            content.append(f"\n📝 INFORMACIÓN ADICIONAL:\n{info_adicional}")
            content.append("=" * 80)
        try:
            txt_file.write_text('\n'.join(content), encoding='utf-8')
            logging.info(f"Reporte TXT generado: {txt_file}")
            return str(txt_file)
        except Exception as e:
            logging.error(f"Error al generar reporte TXT: {e}")
            return None

    def run_daily_monitoring(self, max_docs=None, scope='all', date_start=None, date_end=None):
        logging.info("Iniciando monitoreo...")
        start_time = time.time()
        
        all_results = []
        total_candidates = 0  # Total de edictos concursales antes del filtro de ámbito
        
        if date_start and date_end:
            # Procesar rango de fechas
            current_date = datetime.strptime(date_start, '%Y-%m-%d').date()
            end_date = datetime.strptime(date_end, '%Y-%m-%d').date()
            
            while current_date <= end_date:
                logging.info(f"Procesando fecha: {current_date}")
                date_str = current_date.strftime('%Y-%m-%d')
                dt_obj = datetime.strptime(date_str, '%Y-%m-%d')
                boletin_url = f"https://www.boe.es/boe_j/dias/{dt_obj.year}/{dt_obj.month:02d}/{dt_obj.day:02d}/index.php?l=J"
                if not self.tablon_date:
                    self.tablon_date = dt_obj.strftime('%d/%m/%Y')
                
                # Contar total sin filtro de ámbito
                all_docs = self.find_concursal_documents(boletin_url, scope='all')
                total_candidates += len(all_docs)
                # Aplicar filtro de ámbito
                docs_to_process = [d for d in all_docs if scope == 'all' or any(
                    re.search(r'CORUÑA|LUGO|SANTIAGO|FERROL|VIGO|OURENSE|ORENSE|PONTEVEDRA', d['titulo'], re.IGNORECASE)
                    for _ in [1]
                )] if scope != 'all' else all_docs
                for doc_info in docs_to_process[:max_docs]:
                    content = self.process_document_content(doc_info)
                    if content:
                        entry = {**doc_info, **content, 'fecha_procesamiento': date_str}
                        all_results.append(entry)
                
                current_date += timedelta(days=1)
                time.sleep(1)  # Pausa entre fechas para no sobrecargar el servidor
                
        elif date_start:
            # Procesar fecha única
            dt_obj = datetime.strptime(date_start, '%Y-%m-%d')
            boletin_url = f"https://www.boe.es/boe_j/dias/{dt_obj.year}/{dt_obj.month:02d}/{dt_obj.day:02d}/index.php?l=J"
            self.tablon_date = dt_obj.strftime('%d/%m/%Y')
            
            # Contar total sin filtro, luego filtrar
            all_docs = self.find_concursal_documents(boletin_url, scope='all')
            total_candidates = len(all_docs)
            docs_to_process = self.find_concursal_documents(boletin_url, scope=scope) if scope != 'all' else all_docs
            for doc_info in docs_to_process[:max_docs]:
                content = self.process_document_content(doc_info)
                if content:
                    entry = {**doc_info, **content, 'fecha_procesamiento': date_start}
                    all_results.append(entry)
        else:
            # Procesar último suplemento
            logging.info("Procesando último suplemento disponible.")
            boletin_url = self.find_ultimo_suplemento_link()
            if not boletin_url:
                return None
            
            all_docs = self.find_concursal_documents(boletin_url, scope='all')
            total_candidates = len(all_docs)
            docs_to_process = self.find_concursal_documents(boletin_url, scope=scope) if scope != 'all' else all_docs
            for doc_info in docs_to_process[:max_docs]:
                content = self.process_document_content(doc_info)
                if content:
                    entry = {**doc_info, **content}
                    all_results.append(entry)
        
        if not all_results:
            logging.info("No se encontraron documentos concursales que coincidan con los criterios.")
            return {'total_processed': 0, 'total_candidates': total_candidates}

        execution_time = f"{time.time() - start_time:.2f} segundos"
        logging.info(f"Monitoreo completado. Tiempo de ejecución: {execution_time}")
        
        # Generar archivos
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        df = pd.DataFrame(all_results)
        excel_file = self.output_dir / f"boe_concursal_report_{timestamp}.xlsx"
        df.to_excel(excel_file, index=False, engine='openpyxl')
        logging.info(f"Reporte Excel generado: {excel_file}")
        json_file = self.output_dir / f"boe_concursal_data_{timestamp}.json"
        df.to_json(json_file, orient='records', indent=4, force_ascii=False)
        logging.info(f"Archivo JSON generado: {json_file}")
        txt_file = self.generate_txt_report(all_results, execution_time)
        
        return {
            'total_processed': len(all_results),
            'total_candidates': total_candidates,
            'execution_time': execution_time,
            'excel_file': str(excel_file),
            'json_file': str(json_file),
            'txt_file': txt_file
        }

# FUNCIONES DE HISTORIAL
def agregar_historial(fecha_inicio, fecha_fin, scope, resultados, execution_time):
    """Agregar una ejecución al historial"""
    if 'historial_ejecuciones' not in st.session_state:
        st.session_state['historial_ejecuciones'] = []
    
    ejecucion = {
        'fecha_inicio': fecha_inicio,
        'fecha_fin': fecha_fin,
        'scope': scope,
        'resultados': resultados,
        'execution_time': execution_time,
        'timestamp': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
        'total_docs': len(resultados)
    }
    st.session_state['historial_ejecuciones'].append(ejecucion)
    
    # Mantener solo las últimas 10 ejecuciones
    if len(st.session_state['historial_ejecuciones']) > 10:
        st.session_state['historial_ejecuciones'] = st.session_state['historial_ejecuciones'][-10:]

def mostrar_historial():
    """Mostrar historial y permitir recargar resultados"""
    if 'historial_ejecuciones' not in st.session_state or len(st.session_state['historial_ejecuciones']) == 0:
        st.info('📋 No hay ejecuciones previas en el historial.')
        return None
        
    st.markdown("### 📚 Historial de Ejecuciones")
    
    for i, ejecucion in enumerate(reversed(st.session_state['historial_ejecuciones'])):
        idx = len(st.session_state['historial_ejecuciones']) - i
        
        # Crear título descriptivo
        if ejecucion['fecha_inicio'] == ejecucion['fecha_fin']:
            fecha_desc = ejecucion['fecha_inicio']
        else:
            fecha_desc = f"{ejecucion['fecha_inicio']} a {ejecucion['fecha_fin']}"
            
        scope_desc = "Galicia" if ejecucion['scope'] == 'galicia' else "Todos"
        
        with st.expander(f"🔍 Ejecución #{idx} - {ejecucion['timestamp']} | {fecha_desc} | {scope_desc}"):
            col1, col2 = st.columns(2)
            
            with col1:
                st.write(f"**📅 Fecha inicio:** {ejecucion['fecha_inicio']}")
                st.write(f"**📅 Fecha fin:** {ejecucion['fecha_fin']}")
                st.write(f"**🎯 Ámbito:** {scope_desc}")
            
            with col2:
                st.write(f"**📊 Documentos:** {ejecucion['total_docs']}")
                st.write(f"**⏱️ Tiempo:** {ejecucion['execution_time']}")
                st.write(f"**🕒 Ejecutado:** {ejecucion['timestamp']}")
            
            if st.button(f"🔄 Recargar Resultados", key=f"recargar_{i}"):
                # Recargar resultados en session state
                st.session_state['df_results'] = pd.DataFrame(ejecucion['resultados'])
                st.session_state['execution_summary'] = f"✅ Resultados recargados - {ejecucion['total_docs']} documentos - {ejecucion['execution_time']}"
                st.rerun()

# FUNCIONES DE FORMATEO MEJORADAS
def format_section_line(line_clean):
    """Formatea líneas individuales según su tipo"""
    
    if not line_clean:
        return ""
    
    # Lista de campos principales a formatear
    campos_principales = [
        "ÓRGANO JUDICIAL", "PROCEDIMIENTO", "EDICTO", "DESTINATARIOS", 
        "DEUDOR", "NÚMERO DE CONCURSO", "FECHA", "ADMINISTRADOR CONCURSAL", 
        "FIRMA", "RESOLUCIÓN PROCESAL", "NIG"
    ]
    
    # Verificar si es un campo principal
    for campo in campos_principales:
        if re.match(f'^{re.escape(campo)}\\s*:?\\s*$', line_clean, re.IGNORECASE):
            return f'<div class="seccion-principal">{campo.upper()}:</div>'
    
    # Verificar si es una línea que contiene un campo con datos
    patron_campo = r'^([A-ZÁÉÍÓÚÑ\s]+):\s*(.+)$'
    match = re.match(patron_campo, line_clean)
    if match:
        campo, valor = match.groups()
        if campo.upper() in [c.upper() for c in campos_principales]:
            return f'<strong>{campo.upper()}:</strong> {valor}'
    
    return line_clean

def format_edicto_text(texto_completo):
    """Formatea el texto del edicto para que se parezca al diseño original del BOE"""
    
    if not texto_completo or texto_completo == "No disponible":
        return "Texto no disponible"
    
    # Dividir en líneas y limpiar
    lines = texto_completo.split('\n')
    
    # Eliminar repeticiones exactas consecutivas
    filtered_lines = []
    prev_line = None
    for line in lines:
        line_clean = line.strip()
        if line_clean != prev_line or line_clean == "":
            filtered_lines.append(line)
        prev_line = line_clean
    
    # Eliminar bloques de metadatos repetidos
    final_lines = []
    i = 0
    while i < len(filtered_lines):
        line = filtered_lines[i]
        
        # Detectar y saltar bloques de metadatos duplicados
        if re.match(r'Publicado\s+en:', line.strip(), re.IGNORECASE):
            if any('Publicado en:' in prev_line for prev_line in final_lines[:10]):
                while i < len(filtered_lines) and not re.match(r'^[A-ZÁÉÍÓÚÑ\s]+:', filtered_lines[i].strip()):
                    i += 1
                continue
        
        # Eliminar secciones duplicadas de ÓRGANO JUDICIAL
        if line.strip() == "ÓRGANO JUDICIAL:" and any("ÓRGANO JUDICIAL:" in prev_line for prev_line in final_lines[-10:]):
            i += 1
            while i < len(filtered_lines) and not re.match(r'^[A-ZÁÉÍÓÚÑ\s]+:$', filtered_lines[i].strip()):
                i += 1
            continue
        
        final_lines.append(line)
        i += 1
    
    # Convertir a texto
    texto_limpio = '\n'.join(final_lines)
    
    # Detectar y formatear la sección de INFORMACIÓN ADICIONAL especialmente
    texto_formateado = ""
    in_info_adicional = False
    info_adicional_content = ""
    
    for line in texto_limpio.split('\n'):
        line_clean = line.strip()
        
        # Detectar inicio de INFORMACIÓN ADICIONAL
        if re.match(r'^INFORMACIÓN\s+ADICIONAL\s*:?\s*$', line_clean, re.IGNORECASE):
            in_info_adicional = True
            # No añadir esta línea todavía, la procesaremos al final
            continue
        
        # Si estamos en información adicional, recopilar contenido
        if in_info_adicional:
            # Detectar fin de información adicional (nueva sección o firma)
            if re.match(r'^[A-ZÁÉÍÓÚÑ\s]+:$', line_clean) or re.match(r'^En\s+\w+|El/La\s+Letrado', line_clean):
                in_info_adicional = False
                # Procesar la información adicional acumulada
                if info_adicional_content:
                    texto_formateado += f'\n<div class="info-adicional">'
                    texto_formateado += f'<div class="titulo">INFORMACIÓN ADICIONAL:</div>'
                    texto_formateado += f'{info_adicional_content.strip()}'
                    texto_formateado += f'</div>\n\n'
                    info_adicional_content = ""
                # Continuar con la línea actual
                texto_formateado += format_section_line(line_clean) + '\n'
            else:
                # Acumular contenido de información adicional
                info_adicional_content += line + '\n'
        else:
            # Formatear líneas normales
            texto_formateado += format_section_line(line_clean) + '\n'
    
    # Si quedó información adicional al final
    if info_adicional_content:
        texto_formateado += f'\n<div class="info-adicional">'
        texto_formateado += f'<div class="titulo">INFORMACIÓN ADICIONAL:</div>'
        texto_formateado += f'{info_adicional_content.strip()}'
        texto_formateado += f'</div>'
    
    return texto_formateado.strip()

# STREAMLIT UI

st.set_page_config(layout="wide", page_title="Monitor BOE Deputación - Versión Integral Avanzada", initial_sidebar_state="expanded")

# Forzar tema claro inyectando configuración en el cliente
st.markdown("""
<script>
    window.localStorage.setItem('stActiveTheme', JSON.stringify({
        "name": "Light",
        "emotion": null,
        "base": "light"
    }));
</script>
""", unsafe_allow_html=True)

# Inicialización de st.session_state
if 'df_results' not in st.session_state:
    st.session_state['df_results'] = pd.DataFrame()
if 'latest_json_file_path' not in st.session_state:
    st.session_state['latest_json_file_path'] = None
if 'latest_excel_file_path' not in st.session_state:
    st.session_state['latest_excel_file_path'] = None
if 'latest_txt_file_path' not in st.session_state:
    st.session_state['latest_txt_file_path'] = None
if 'execution_status_message' not in st.session_state:
    st.session_state['execution_status_message'] = "Seleccione una opción y pulse '▶️ Ejecutar monitoreo del BOE ahora' para empezar."
if 'execution_summary' not in st.session_state:
    st.session_state['execution_summary'] = ""
if 'last_fecha_inicio' not in st.session_state:
    st.session_state['last_fecha_inicio'] = "—"
if 'total_candidates' not in st.session_state:
    st.session_state['total_candidates'] = 0

# CSS personalizado mejorado — adaptativo claro/oscuro vía JS
st.markdown("""
<style>
    /* ── Tema OSCURO (clase inyectada por JS) ────────────────────────── */
    body.boe-dark .metric-card            { background: #1e2530 !important; border-color: #2d3a4a !important; box-shadow: 0 1px 6px rgba(0,0,0,0.3) !important; }
    body.boe-dark .metric-card .mc-label  { color: #7a8fa6 !important; }
    body.boe-dark .metric-card .mc-sub    { color: #7a8fa6 !important; }
    body.boe-dark .metric-card.green .mc-value { color: #28a745 !important; }
    body.boe-dark .metric-card.blue  .mc-value { color: #4a9eff !important; }
    body.boe-dark .metric-card.amber .mc-value { color: #e6a817 !important; }
    body.boe-dark .metric-card.green { border-left-color: #28a745 !important; }
    body.boe-dark .metric-card.blue  { border-left-color: #4a9eff !important; }
    body.boe-dark .metric-card.amber { border-left-color: #e6a817 !important; }

    body.boe-dark .results-table-wrap         { border-color: #2d3a4a !important; }
    body.boe-dark .results-table              { color: #d0d8e4 !important; }
    body.boe-dark .results-table thead tr     { background: #141c28 !important; }
    body.boe-dark .results-table thead th     { color: #7a8fa6 !important; border-color: #2d3a4a !important; }
    body.boe-dark .results-table tbody tr     { border-color: #232d3b !important; }
    body.boe-dark .results-table tbody tr:hover { background: #1e2940 !important; }
    body.boe-dark .results-table .col-num     { color: #5a6a80 !important; }
    body.boe-dark .results-table .col-titulo  { color: #b8c4d4 !important; }
    body.boe-dark .results-table .col-link a  { color: #4a9eff !important; }
    body.boe-dark .results-table .col-data    { color: #d0d8e4 !important; }
    body.boe-dark .results-table .col-empty   { color: #4a5a70 !important; }
    body.boe-dark .results-table .col-id      { color: #a0b4c8 !important; }
    body.boe-dark .results-table .col-date    { color: #a0b4c8 !important; }

    body.boe-dark .download-section           { background: #1a2130 !important; border-color: #2d3a4a !important; }
    body.boe-dark .download-section h4        { color: #7a8fa6 !important; }

    /* ── Tema CLARO (por defecto, sin clase) ────────────────────────── */
    .metric-card {
        flex: 1;
        background: #f4f7fb;
        border: 1px solid #c8d4e8;
        border-radius: 10px;
        padding: 1.1rem 1.3rem;
        display: flex;
        flex-direction: column;
        gap: 0.3rem;
        box-shadow: 0 1px 4px rgba(0,0,0,0.07);
    }
    .metric-card .mc-label {
        font-size: 0.72rem;
        color: #4a6080;
        text-transform: uppercase;
        letter-spacing: 0.07em;
        font-weight: 700;
    }
    .metric-card .mc-value {
        font-size: 2rem;
        font-weight: 800;
        color: #0d1a30;
        line-height: 1.1;
    }
    .metric-card .mc-sub {
        font-size: 0.78rem;
        color: #4a6080;
        margin-top: 0.1rem;
    }
    .metric-card.green { border-left: 4px solid #1a7a32; }
    .metric-card.blue  { border-left: 4px solid #1456a0; }
    .metric-card.amber { border-left: 4px solid #b07800; }
    .metric-card.green .mc-value { color: #1a7a32; }
    .metric-card.blue  .mc-value { color: #1456a0; }
    .metric-card.amber .mc-value { color: #b07800; }

    .metric-row {
        display: flex;
        gap: 1rem;
        margin: 0.5rem 0 1.8rem 0;
    }

    .results-table-wrap {
        margin: 0.5rem 0 1.5rem 0;
        overflow-x: auto;
        border-radius: 10px;
        border: 1px solid #c8d4e8;
        box-shadow: 0 1px 4px rgba(0,0,0,0.07);
    }
    .results-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.85rem;
        color: #1a2540;
    }
    .results-table thead tr { background: #e2e8f2; }
    .results-table thead th {
        padding: 0.7rem 0.9rem;
        text-align: left;
        font-weight: 700;
        font-size: 0.75rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #4a6080;
        white-space: nowrap;
        border-bottom: 2px solid #c8d4e8;
    }
    .results-table tbody tr {
        border-bottom: 1px solid #dde4ef;
        transition: background 0.12s;
    }
    .results-table tbody tr:hover { background: #e8f0fb !important; }
    .results-table tbody td { padding: 0.65rem 0.9rem; vertical-align: top; }
    .results-table .col-num  { color: #4a6080; font-size: 0.78rem; text-align: center; white-space: nowrap; width: 36px; font-weight: 600; }
    .results-table .col-titulo { max-width: 260px; font-size: 0.82rem; color: #2a3a58; line-height: 1.4; }
    .results-table .col-link a { color: #1456a0; text-decoration: none; font-weight: 600; white-space: nowrap; font-size: 0.82rem; }
    .results-table .col-link a:hover { text-decoration: underline; }
    .results-table .col-data  { color: #1a2540; font-size: 0.83rem; }
    .results-table .col-empty { color: #8a9ab8; font-style: italic; font-size: 0.78rem; }
    .results-table .col-id    { font-family: 'Courier New', monospace; font-size: 0.8rem; color: #2a4060; }
    .results-table .col-date  { white-space: nowrap; font-size: 0.82rem; color: #2a4060; font-weight: 500; }

    .download-section {
        background: #f0f4fa;
        border: 1px solid #c8d4e8;
        border-radius: 10px;
        padding: 1.2rem 1.5rem 0.8rem 1.5rem;
        margin: 1.5rem 0;
        box-shadow: 0 1px 4px rgba(0,0,0,0.07);
    }
    .download-section h4 {
        margin: 0 0 0.8rem 0;
        font-size: 0.75rem;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: #4a6080;
        font-weight: 700;
    }

    /* ── Layout general ──────────────────────────────────────────────── */
    .main > div { padding-top: 1.5rem; }

    /* ── Botón ejecutar ──────────────────────────────────────────────── */
    .run-btn-wrapper {
        display: flex;
        justify-content: center;
        margin: 1.5rem 0 0.5rem 0;
    }
    .run-btn-wrapper .stButton > button {
        width: 420px;
        height: 3.2rem;
        font-size: 1.1rem;
        font-weight: bold;
        border-radius: 8px;
        background: linear-gradient(90deg, #1a6fc4, #1456a0);
        color: white !important;
        border: none;
        box-shadow: 0 2px 8px rgba(26,111,196,0.25);
        transition: box-shadow 0.2s, transform 0.1s;
    }
    .run-btn-wrapper .stButton > button:hover {
        box-shadow: 0 4px 16px rgba(26,111,196,0.4);
        transform: translateY(-1px);
    }

    /* ── Contenido edicto ────────────────────────────────────────────── */
    .edicto-content {
        background-color: #ffffff;
        padding: 20px;
        border-radius: 8px;
        border: 1px solid #d8e0ec;
        font-family: 'Times New Roman', Times, serif;
        font-size: 13px;
        line-height: 1.5;
        color: #111111;
        white-space: pre-wrap;
        word-wrap: break-word;
        user-select: text;
        -webkit-user-select: text;
        max-height: 600px;
        overflow-y: auto;
        box-shadow: 0 2px 6px rgba(0,0,0,0.08);
    }
    .edicto-content .seccion-principal {
        font-weight: bold;
        color: #000000;
        margin-top: 20px;
        margin-bottom: 10px;
        text-decoration: underline;
        display: block;
    }
    .edicto-content .info-adicional {
        background-color: #f4f8ff;
        padding: 15px;
        margin-top: 20px;
        border-left: 4px solid #1456a0;
        border-radius: 4px;
    }
    .edicto-content .info-adicional .titulo {
        font-weight: bold;
        font-size: 14px;
        color: #000000;
        margin-bottom: 10px;
        text-decoration: underline;
    }
</style>

<script>
(function() {
    function applyTheme() {
        // Streamlit pone data-theme en el div raíz de la app
        var app = document.querySelector('[data-testid="stApp"]') ||
                  document.querySelector('.stApp') ||
                  document.documentElement;
        var theme = app ? app.getAttribute('data-theme') : null;

        // También intentar leer el localStorage de Streamlit
        if (!theme) {
            try {
                var stored = localStorage.getItem('stActiveTheme');
                if (stored) {
                    var parsed = JSON.parse(stored);
                    theme = parsed && parsed.name === 'Dark' ? 'dark' : 'light';
                }
            } catch(e) {}
        }

        if (theme === 'dark') {
            document.body.classList.add('boe-dark');
        } else {
            document.body.classList.remove('boe-dark');
        }
    }

    // Aplicar al cargar
    applyTheme();

    // Observar cambios en el DOM por si Streamlit cambia el tema
    var observer = new MutationObserver(applyTheme);
    observer.observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ['data-theme'] });

    // También escuchar con intervalo por si el observer no atrapa el cambio
    setInterval(applyTheme, 1000);
})();
</script>
""", unsafe_allow_html=True)

# Sidebar
st.sidebar.title("Menú Monitor BOE")
with st.sidebar.expander("ℹ️ ¿Qué hace esta aplicación?"):
    st.markdown(
        "Es un monitor automatizado de edictos de procedimientos concursales "
        "publicados en el Tablón Edictal Judicial Único del BOE.\n\n"
        "Accede al BOE, extrae los edictos concursales, estructura la información "
        "y genera informes descargables en Excel, JSON y TXT.\n\n"
        "Permite filtrar solo por edictos de Galicia o de toda España, buscar por "
        "fecha concreta o rango de fechas, y guarda un historial de las últimas "
        "10 ejecuciones para poder recuperar resultados anteriores."
    )
st.sidebar.markdown("---")

# Tabs en sidebar
tab_mode = st.sidebar.radio("🎛️ Modo de operación:", ["🔍 Nueva búsqueda", "📚 Historial"])

if tab_mode == "🔍 Nueva búsqueda":
    st.sidebar.markdown("### Parámetros de búsqueda")
    
    scope_options = {
        "Procesar solo edictos de Galicia": "galicia",
        "Procesar todos los edictos": "all"
    }
    
    selected_scope_label = st.sidebar.radio(
        "Seleccione el ámbito de la búsqueda:",
        options=list(scope_options.keys())
    )
    
    scope_value = scope_options[selected_scope_label]
    
    st.sidebar.markdown("### 📅 Configuración de fechas")
    
    # Selector de modo de fecha
    date_mode = st.sidebar.radio(
        "Seleccione el modo de búsqueda:",
        ["📅 Fecha única", "📊 Rango de fechas"]
    )
    
    fecha_inicio = None
    fecha_fin = None
    
    if date_mode == "📅 Fecha única":
        selected_date = st.sidebar.date_input(
            "Seleccione una fecha:",
            value=date.today(),
            max_value=date.today(),
            format="DD/MM/YYYY"
        )
        fecha_inicio = selected_date.strftime('%Y-%m-%d')
        fecha_fin = fecha_inicio
        
    elif date_mode == "📊 Rango de fechas":
        col1, col2 = st.sidebar.columns(2)
        with col1:
            start_date = st.date_input(
                "Fecha inicio:",
                value=date.today() - timedelta(days=7),
                max_value=date.today(),
                format="DD/MM/YYYY",
                key="start_date"
            )
        with col2:
            end_date = st.date_input(
                "Fecha fin:",
                value=date.today(),
                max_value=date.today(),
                format="DD/MM/YYYY",
                key="end_date"
            )
        
        if start_date > end_date:
            st.sidebar.error("❌ La fecha de inicio debe ser anterior a la fecha de fin")
        else:
            fecha_inicio = start_date.strftime('%Y-%m-%d')
            fecha_fin = end_date.strftime('%Y-%m-%d')
            days_diff = (end_date - start_date).days + 1
            st.sidebar.info(f"📊 Procesando {days_diff} día(s)")
    
else:  # Modo historial
    st.sidebar.markdown("### 📚 Gestión de Historial")
    if st.sidebar.button("🗑️ Limpiar historial"):
        st.session_state['historial_ejecuciones'] = []
        st.sidebar.success("✅ Historial limpiado")

# Lógica Principal
st.title("Monitor de edictos concursales del BOE")

if tab_mode == "📚 Historial":
    mostrar_historial()
else:
    output_dir_script = Path("./output_boe_monitor_integral")
    output_dir_script.mkdir(parents=True, exist_ok=True)
    
    status_message_placeholder = st.empty()
    status_message_placeholder.info(st.session_state['execution_status_message'])

    # Validar configuración antes de mostrar botón
    can_execute = True
    if date_mode == "📊 Rango de fechas" and (not fecha_inicio or not fecha_fin):
        can_execute = False
        st.warning("⚠️ Configure correctamente el rango de fechas")

    st.markdown('<div class="run-btn-wrapper">', unsafe_allow_html=True)
    run_clicked = can_execute and st.button("▶️ Ejecutar monitoreo del BOE ahora", use_container_width=False)
    st.markdown('</div>', unsafe_allow_html=True)

    if run_clicked:
        st.session_state['execution_status_message'] = "Iniciando monitoreo..."
        status_message_placeholder.info(st.session_state['execution_status_message'])
        # Limpiar datos anteriores
        for key in ['execution_summary', 'df_results', 'latest_json_file_path', 'latest_excel_file_path', 'latest_txt_file_path']:
            if 'df' in key:
                st.session_state[key] = pd.DataFrame()
            elif 'path' in key:
                st.session_state[key] = None
            else:
                st.session_state[key] = ""
        
        try:
            monitor = BOEConcursalMonitor(output_dir=str(output_dir_script))
            
            # Determinar parámetros de fecha
            date_start = fecha_inicio
            date_end = fecha_fin if date_mode == "📊 Rango de fechas" else fecha_inicio
            
            with st.spinner('🔍 Procesando BOE...'):
                result = monitor.run_daily_monitoring(
                    scope=scope_value, 
                    date_start=date_start,
                    date_end=date_end
                )
            
            if result is None or result.get('total_processed', 0) == 0:
                st.session_state['execution_status_message'] = "No se encontraron documentos concursales que coincidan con los criterios."
                status_message_placeholder.warning(st.session_state['execution_status_message'])
            else:
                st.session_state['execution_summary'] = f"✅ Monitoreo completado — {result['total_processed']} edicto(s) procesado(s) en {result['execution_time']}"
                st.session_state['execution_status_message'] = "✅ Monitoreo completado."
                st.session_state['last_fecha_inicio'] = fecha_inicio if fecha_inicio == fecha_fin else f"{fecha_inicio} – {fecha_fin}"
                st.session_state['total_candidates'] = result.get('total_candidates', 0)
                status_message_placeholder.success(st.session_state['execution_status_message'])
                
                # Actualizar paths de archivos
                st.session_state['latest_excel_file_path'] = Path(result.get('excel_file'))
                st.session_state['latest_json_file_path'] = Path(result.get('json_file'))
                st.session_state['latest_txt_file_path'] = Path(result.get('txt_file'))
                
                # Cargar datos para visualización
                if st.session_state.get('latest_json_file_path'):
                    with open(st.session_state['latest_json_file_path'], 'r', encoding='utf-8') as f:
                        data = json.load(f)
                        st.session_state['df_results'] = pd.DataFrame(data)
                        
                        # Agregar al historial
                        agregar_historial(
                            fecha_inicio or "último suplemento",
                            fecha_fin or "último suplemento", 
                            scope_value,
                            data,
                            result['execution_time']
                        )
                        
        except Exception as e:
            st.session_state['execution_status_message'] = "❌ Error en la ejecución."
            status_message_placeholder.error(st.session_state['execution_status_message'])
            st.error(f"Detalles del error: {e}")

# Visualización de Resultados
if st.session_state['execution_summary']:
    # Extraer métricas del mensaje de resumen
    import re as _re
    _m = _re.search(r'(\d+) edicto', st.session_state['execution_summary'])
    _t = _re.search(r'en ([\d.,]+ \w+)', st.session_state['execution_summary'])
    _num_edictos = _m.group(1) if _m else "—"
    _tiempo = _t.group(1) if _t else "—"
    _total_cand = st.session_state.get('total_candidates', 0)

    # Formatear fecha: convertir YYYY-MM-DD a DD-MM-YYYY si procede
    _fecha_raw = st.session_state.get('last_fecha_inicio', '—')
    def _fmt_fecha(f):
        import re as _r2
        # Fecha única YYYY-MM-DD
        m = _r2.match(r'^(\d{4})-(\d{2})-(\d{2})$', f)
        if m: return f"{m.group(3)}-{m.group(2)}-{m.group(1)}"
        # Rango YYYY-MM-DD – YYYY-MM-DD
        m2 = _r2.match(r'^(\d{4})-(\d{2})-(\d{2})\s*[–-]\s*(\d{4})-(\d{2})-(\d{2})$', f)
        if m2: return f"{m2.group(3)}-{m2.group(2)}-{m2.group(1)} – {m2.group(6)}-{m2.group(5)}-{m2.group(4)}"
        return f
    _fecha_resumen = _fmt_fecha(_fecha_raw)

    _sub_edictos = f"de {_total_cand} edictos concursales totales" if _total_cand else "procedimientos concursales"

    st.subheader("Resumen del monitoreo")
    st.markdown(f"""
    <div class="metric-row">
        <div class="metric-card green">
            <div class="mc-label">Edictos encontrados</div>
            <div class="mc-value">{_num_edictos}</div>
            <div class="mc-sub">{_sub_edictos}</div>
        </div>
        <div class="metric-card blue">
            <div class="mc-label">Tiempo de proceso</div>
            <div class="mc-value">{_tiempo}</div>
            <div class="mc-sub">duración total</div>
        </div>
        <div class="metric-card amber">
            <div class="mc-label">Fecha consultada</div>
            <div class="mc-value" style="font-size:1.3rem;">{_fecha_resumen}</div>
            <div class="mc-sub">período de búsqueda</div>
        </div>
    </div>
    """, unsafe_allow_html=True)

if not st.session_state['df_results'].empty:
    df = st.session_state['df_results']
    st.subheader("Resultados del monitoreo")

    # Construir tabla HTML propia con diseño coherente con tema oscuro
    def _val(v, fallback="—"):
        if not v or str(v).strip() in ["", "(ver texto completo del edicto)", "(ver información adicional)"]:
            return f'<span class="col-empty">—</span>'
        return v

    rows_html = ""
    for i, row in df.iterrows():
        url = row.get('url', '#')
        titulo = row.get('titulo', 'No disponible')
        deudor = _val(row.get('deudor', ''))
        cif = _val(row.get('cif_dni_nie', ''))
        concurso = _val(row.get('numero_concurso', ''))
        fecha = _val(row.get('fecha_auto', ''))
        rows_html += f"""
        <tr>
            <td class="col-num">{i+1}</td>
            <td class="col-titulo">{titulo}</td>
            <td class="col-link"><a href="{url}" target="_blank">🔗 Ver edicto</a></td>
            <td class="col-data">{deudor}</td>
            <td class="col-id">{cif}</td>
            <td class="col-id">{concurso}</td>
            <td class="col-date">{fecha}</td>
        </tr>"""

    st.markdown(f"""
    <div class="results-table-wrap">
    <table class="results-table">
        <thead><tr>
            <th>Nº</th><th>Título</th><th>Enlace</th>
            <th>Deudor</th><th>CIF/DNI/NIE</th><th>Nº concurso</th><th>Fecha auto</th>
        </tr></thead>
        <tbody>{rows_html}</tbody>
    </table>
    </div>
    """, unsafe_allow_html=True)

    # Descarga en caja destacada
    st.markdown('<div class="download-section"><h4>Descargar resultados</h4>', unsafe_allow_html=True)
    col_excel, col_json, col_txt = st.columns(3)
    with col_excel:
        if st.session_state.get('latest_excel_file_path'):
            with open(st.session_state['latest_excel_file_path'], "rb") as file:
                st.download_button("📊 Descargar Excel", file,
                    file_name=st.session_state['latest_excel_file_path'].name,
                    mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    use_container_width=True)
    with col_json:
        if st.session_state.get('latest_json_file_path'):
            with open(st.session_state['latest_json_file_path'], "rb") as file:
                st.download_button("📄 Descargar JSON", file,
                    file_name=st.session_state['latest_json_file_path'].name,
                    mime="application/json", use_container_width=True)
    with col_txt:
        if st.session_state.get('latest_txt_file_path'):
            with open(st.session_state['latest_txt_file_path'], "rb") as file:
                st.download_button("📝 Descargar TXT", file,
                    file_name=st.session_state['latest_txt_file_path'].name,
                    mime="text/plain", use_container_width=True)
    st.markdown('</div>', unsafe_allow_html=True)

    # Texto completo integrado fila a fila
    st.subheader("Texto completo de los edictos")
    for i, row in df.iterrows():
        texto_completo = str(row.get('texto_completo', 'No disponible'))
        titulo_completo = str(row.get('titulo', 'Documento'))
        with st.expander(f"📋 {i+1}. {titulo_completo}"):
            formatted_text = format_edicto_text(texto_completo)
            st.markdown(f'<div class="edicto-content">{formatted_text}</div>',
                        unsafe_allow_html=True)

elif "completado" in st.session_state['execution_status_message'].lower():
    st.info("No se encontraron documentos concursales que coincidan con los criterios de búsqueda.")

st.markdown("---")
st.markdown("*Monitor BOE | Desarrollado con Streamlit*")
