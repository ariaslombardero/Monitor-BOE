"""Funciones de extracción de la versión anterior, copiadas sin cambios de app_boe_monitor.py (l. 7-319).
Sirven de referencia: las pruebas de la versión 2 comprueban que el parser nuevo da la misma información adicional
y el mismo TXT. No se usan en la aplicación."""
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
