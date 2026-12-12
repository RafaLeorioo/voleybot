import os
import json
import requests
import pdfplumber
import re

CATEGORIAS = [
    {
        "nombre": "Senior Masculino",
        "url_fvbcv": "https://fvbcv.com/exportar_competiciones.php?idens=1825",
        "json_partidos": "partidos.json",
        "json_clasif": "clasificacion.json"
    },
    {
        "nombre": "Juvenil Femenino",
        "url_fvbcv": "https://fvbcv.com/exportar_competiciones.php?idens=1812",
        "json_partidos": "partidos_femenino.json",
        "json_clasif": "clasificacion_femenino.json"
    },
    {
        "nombre": "Infantil Femenino",
        "url_fvbcv": "https://fvbcv.com/exportar_competiciones.php?idens=1850",
        "json_partidos": "partidos_infantil.json",
        "json_clasif": "clasificacion_infantil.json"
    },
    {
        "nombre": "Cadete Femenino",
        "url_fvbcv": "https://fvbcv.com/exportar_competiciones.php?idens=1801",
        "json_partidos": "partidos_cadete.json",
        "json_clasif": "clasificacion_cadete.json"
    }
]

def extraer_clasificacion(pdf_path, json_output_path):
    clasificacion = []
    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page in pdf.pages:
                tables = page.extract_tables()
                for table in tables:
                    if not table:
                        continue
                    
                    filas_clasificacion = []
                    esperado = 1
                    
                    for row in table:
                        if not row or not row[0]:
                            continue
                        
                        val_pos = row[0].strip()
                        
                        if val_pos.isdigit() and int(val_pos) == esperado:
                            equipo_candidato = row[1].strip() if len(row) > 1 else ""
                            
                            if equipo_candidato and not "/" in equipo_candidato and ":" not in equipo_candidato:
                                if equipo_candidato.upper() != "EQUIPO" and equipo_candidato.upper() != "CLASIFICACION":
                                    filas_clasificacion.append(row)
                                    esperado += 1
                    
                    if len(filas_clasificacion) >= 3:
                        for row in filas_clasificacion:
                            item = {
                                "posicion": row[0].strip(),
                                "equipo": row[1].strip() if len(row) > 1 else "",
                                "pj": row[2].strip() if len(row) > 2 else "",
                                "pg3": row[3].strip() if len(row) > 3 else "",
                                "pg2": row[4].strip() if len(row) > 4 else "",
                                "pp1": row[5].strip() if len(row) > 5 else "",
                                "pp0": row[6].strip() if len(row) > 6 else "",
                                "sf": row[8].strip() if len(row) > 8 else "",
                                "sc": row[9].strip() if len(row) > 9 else "",
                                "pf": row[10].strip() if len(row) > 10 else "",
                                "pc": row[11].strip() if len(row) > 11 else "",
                                "ptos": row[12].strip() if len(row) > 12 else ""
                            }
                            if item not in clasificacion:
                                clasificacion.append(item)
                        break
                if clasificacion:
                    break
        
        if clasificacion:
            with open(json_output_path, 'w', encoding='utf-8') as f:
                json.dump(clasificacion, f, ensure_ascii=False, indent=4)
            print(f"✅ ¡Clasificación extraída en {json_output_path}!")
        else:
            print(f"⚠️ No se pudo extraer la clasificación en {json_output_path}")
    except Exception as e:
        print(f"❌ Error en clasificación: {e}")

def separar_fecha_hora(celda):
    """Convierte la celda FECHA del PDF ('12/12/2026 18:00') en ('12/12/2026', '18:00').
    Devuelve None si no se entiende, para no borrar una fecha buena por un texto raro."""
    m = re.search(r'(\d{1,2})/(\d{1,2})/(\d{4})\s+(\d{1,2}):(\d{2})', str(celda or ""))
    if not m:
        return None
    dia, mes, anio, hora, minutos = m.groups()
    return f"{int(dia):02d}/{int(mes):02d}/{anio}", f"{int(hora):02d}:{minutos}"

HUECO_ENTRE_CELDAS = 6  # puntos: más separación que esto entre dos palabras = otra celda

def leer_filas_partidos(page):
    """Devuelve las filas de partidos de una página como listas de 6 textos:
    [jornada, fecha, local, resultado, visitante, pabellón].

    Por qué no se usa extract_tables(): en el PDF de la federación los textos están centrados y
    los largos se salen de su celda, así que extract_tables() pega las primeras letras del
    pabellón al equipo visitante ('CD BIARENSE P') y corta el final del pabellón. Aquí se leen
    las palabras tal como están escritas y se reparten por columnas según su posición."""
    palabras = page.extract_words()
    filas = []
    for tabla in page.find_tables():
        for fila in tabla.rows:
            celdas = fila.cells
            if len(celdas) < 6 or any(c is None for c in celdas[:6]):
                continue
            centros = [(c[0] + c[2]) / 2 for c in celdas[:6]]
            arriba, abajo = fila.bbox[1], fila.bbox[3]
            propias = [w for w in palabras if arriba <= (w["top"] + w["bottom"]) / 2 <= abajo]
            if not propias:
                continue

            # Agrupar por líneas (por si algún texto ocupa dos) y, en cada línea, en bloques de texto
            propias.sort(key=lambda w: ((w["top"] + w["bottom"]) / 2, w["x0"]))
            lineas, actual = [], [propias[0]]
            for w in propias[1:]:
                if abs((w["top"] + w["bottom"]) / 2 - (actual[0]["top"] + actual[0]["bottom"]) / 2) <= 3:
                    actual.append(w)
                else:
                    lineas.append(actual)
                    actual = [w]
            lineas.append(actual)

            textos = [[] for _ in range(6)]
            for linea in lineas:
                linea.sort(key=lambda w: w["x0"])
                bloque = [linea[0]]
                bloques = []
                for w in linea[1:]:
                    if w["x0"] - bloque[-1]["x1"] > HUECO_ENTRE_CELDAS:
                        bloques.append(bloque)
                        bloque = [w]
                    else:
                        bloque.append(w)
                bloques.append(bloque)
                for bl in bloques:
                    centro = (bl[0]["x0"] + bl[-1]["x1"]) / 2
                    col = min(range(6), key=lambda i: abs(centros[i] - centro))
                    textos[col].append(" ".join(w["text"] for w in bl))

            fila_txt = [" ".join(t).strip() for t in textos]
            if fila_txt[0].isdigit() and separar_fecha_hora(fila_txt[1]):
                filas.append(fila_txt)
    return filas

def filas_de_la_pagina(page):
    """Filas de partidos de la página; si la lectura precisa no encuentra nada, usa el método antiguo."""
    filas = []
    try:
        filas = leer_filas_partidos(page)
    except Exception as e:
        print(f"⚠️ Lectura precisa fallida, uso el método antiguo: {e}")
    if filas:
        return filas
    for table in page.extract_tables():
        for row in table:
            if row and len(row) >= 6 and row[0] and str(row[0]).strip().isdigit():
                filas.append([str(c or "").strip() for c in row[:6]])
    return filas

def mismo_equipo(a, b):
    """Compara dos nombres de equipo. Los JSON antiguos guardaron letras de más al final
    ('CD BIARENSE PAB' por 'CD BIARENSE'): se aceptan si solo sobra una palabra corta."""
    a, b = a.strip().upper(), b.strip().upper()
    if a == b:
        return True
    corto, largo = sorted((a, b), key=len)
    if not largo.startswith(corto + " "):
        return False
    resto = largo[len(corto):].strip()
    return resto.isalpha() and len(resto) <= 3

def buscar_partido(partidos, local, visitante):
    """Busca el partido en el JSON: primero por nombres exactos y, si no, tolerando las letras de más."""
    for exacto in (True, False):
        for p in partidos:
            pl, pv = p.get("local", ""), p.get("visitante", "")
            if exacto:
                coincide = pl.strip().upper() == local and pv.strip().upper() == visitante
            else:
                coincide = mismo_equipo(pl, local) and mismo_equipo(pv, visitante)
            if coincide:
                return p
    return None

def aplicar_resultado(p, celda_res):
    """Pone en el partido el resultado y los parciales de la celda RES. del PDF. True si hubo cambios."""
    match_res = re.search(r'([0-3]\s*-\s*[0-3])', celda_res)
    if match_res:
        resultado_limpio = match_res.group(1).replace(" ", "")
        match_parciales = re.search(r'\((.*?)\)', celda_res)
        parciales_limpios = match_parciales.group(1) if match_parciales else ""
        if p.get("resultado") != resultado_limpio or not p.get("jugado"):
            p["resultado"] = resultado_limpio
            p["parciales"] = parciales_limpios
            p["jugado"] = True
            p["estado"] = "Finalizado"
            return True
    else:
        # Si no hay resultado en el PDF, aseguramos que quede como Pendiente
        if p.get("jugado") or p.get("estado") != "Pendiente" or p.get("resultado") != "VS":
            p["resultado"] = "VS"
            p["parciales"] = ""
            p["jugado"] = False
            p["estado"] = "Pendiente"
            return True
    return False

def numero_jornada(texto):
    digitos = re.sub(r'\D', '', str(texto or ""))
    return int(digitos) if digitos else None

def extraer_partidos(pdf_path, json_output_path):
    try:
        partidos_existentes = []
        if os.path.exists(json_output_path):
            with open(json_output_path, 'r', encoding='utf-8') as f:
                partidos_existentes = json.load(f)

        actualizados = 0
        nuevos = 0
        with pdfplumber.open(pdf_path) as pdf:
            for page in pdf.pages:
                for jornada, celda_fecha, local, celda_res, visitante, pabellon in filas_de_la_pagina(page):
                    local_pdf, visitante_pdf = local.strip().upper(), visitante.strip().upper()
                    if not local_pdf or not visitante_pdf:
                        continue
                    if "DESCANSA" in local_pdf or "DESCANSA" in visitante_pdf:
                        continue  # jornada de descanso: no es un partido (la web ya la muestra como DESCANSO)

                    p = buscar_partido(partidos_existentes, local_pdf, visitante_pdf)
                    nueva = separar_fecha_hora(celda_fecha)

                    if p is None:
                        # Partido nuevo: solo se añaden los del Biarense (la federación publica los de todos los equipos)
                        if "BIARENSE" not in local_pdf + visitante_pdf or not nueva:
                            continue
                        n = numero_jornada(jornada)
                        if n is None:
                            continue
                        if any(numero_jornada(x.get("jornada")) == n for x in partidos_existentes):
                            print(f"⚠️ Jornada {n} ya existe con otros equipos; no añado {local_pdf} vs {visitante_pdf}")
                            continue
                        p = {
                            "jornada": f"Jornada {n}",
                            "fecha": nueva[0],
                            "hora": nueva[1],
                            "condicion": "Casa" if "BIARENSE" in local_pdf else "Fuera",
                            "local": local_pdf,
                            "visitante": visitante_pdf,
                            "ubicacion": pabellon,
                            "resultado": "VS",
                            "parciales": "",
                            "jugado": False,
                            "estado": "Pendiente",
                        }
                        aplicar_resultado(p, celda_res)
                        partidos_existentes.append(p)
                        print(f"🆕 Partido nuevo: Jornada {n} · {local_pdf} vs {visitante_pdf} · {nueva[0]} {nueva[1]}")
                        nuevos += 1
                        continue

                    # Nombres: se dejan tal como los escribe la federación (limpia las letras de más de antes)
                    if p.get("local") != local_pdf or p.get("visitante") != visitante_pdf:
                        p["local"], p["visitante"] = local_pdf, visitante_pdf
                        actualizados += 1

                    # Fecha y hora: si la federación las cambia, se actualizan aquí también
                    if nueva and (p.get("fecha") != nueva[0] or p.get("hora") != nueva[1]):
                        print(f"📅 Cambio de horario ({local_pdf} vs {visitante_pdf}): "
                              f"{p.get('fecha')} {p.get('hora')} → {nueva[0]} {nueva[1]}")
                        p["fecha"], p["hora"] = nueva
                        actualizados += 1

                    # Pabellón: si cambia de sede se actualiza; si la celda viene vacía no se borra el anterior
                    if pabellon and p.get("ubicacion") != pabellon:
                        print(f"📍 Cambio de pabellón ({local_pdf} vs {visitante_pdf}): "
                              f"{p.get('ubicacion')} → {pabellon}")
                        p["ubicacion"] = pabellon
                        actualizados += 1

                    if aplicar_resultado(p, celda_res):
                        actualizados += 1

        # Los partidos nuevos van en su sitio: ordenados por jornada
        partidos_existentes.sort(key=lambda x: numero_jornada(x.get("jornada")) or 0)

        with open(json_output_path, 'w', encoding='utf-8') as f:
            json.dump(partidos_existentes, f, ensure_ascii=False, indent=4)

        print(f"✅ Partidos actualizados en {json_output_path} ({actualizados} cambios, {nuevos} nuevos)")
    except Exception as e:
        print(f"❌ Error en partidos: {e}")

def procesar_todo():
    for cat in CATEGORIAS:
        print(f"\n--- Procesando: {cat['nombre']} ---")
        try:
            response = requests.get(cat['url_fvbcv'])
            if response.status_code == 200:
                pdf_temp = "temp_competencia.pdf"
                with open(pdf_temp, "wb") as f:
                    f.write(response.content)
                
                extraer_partidos(pdf_temp, cat['json_partidos'])
                extraer_clasificacion(pdf_temp, cat['json_clasif'])
                
                if os.path.exists(pdf_temp):
                    os.remove(pdf_temp)
            else:
                print(f"❌ Error descargando PDF. Código: {response.status_code}")
        except Exception as e:
            print(f"❌ Error procesando {cat['nombre']}: {e}")

if __name__ == "__main__":
    procesar_todo()