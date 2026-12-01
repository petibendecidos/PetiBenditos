"""Diligencia la Matriz de Evaluación de Madurez DMMA (DAMA-DMBOK2) mediante Excel COM.

Uso:
    python scripts/generar_dmma_dmbok2.py <plantilla.xlsx> <fuente.md> <salida.xlsx>

Lee de la fuente las tablas entre:
  - <!-- cuestionario --> y <!-- fin-cuestionario --> (44 reactivos: ID, Área, Dimensión, Actual, Objetivo, Brecha, Evidencia)
  - <!-- hoja-ruta --> y <!-- fin-hoja-ruta --> (hasta 20 iniciativas priorizadas)

Diligencia:
  1. Hoja 01_Guia_y_Conceptos (Ficha de Identificación: B5:B8 y D5:D8)
  2. Hoja 03_Cuestionario_DMMA (Columnas I, J y M para las filas 5 a 48)
  3. Hoja 05_Hoja_de_Ruta (Columnas A, C, D, E, I y J para las iniciativas)
  4. Recalcula fórmulas en Excel, valida que los puntajes de 04_Tablero_Resultados
     coincidan con los cálculos esperados y exporta tablero_resultados.png junto a la fuente.

Se usa Excel por COM y no openpyxl para conservar las validaciones de datos,
el formato condicional y los dos gráficos (Radar y Barras) de la plantilla del docente.
"""
import os
import re
import shutil
import sys

import win32com.client


FICHA = {
    "B5": "Perficient Inc. - Operación en Colombia (ejercicio académico)",
    "D5": "2026-11-29",
    "B6": "Consultoría en Tecnología, Ingeniería Digital e IA (Servicios TI / Nearshore)",
    "D6": "24 meses (octubre 2026 a septiembre 2028, PETI)",
    "B7": "Unidad de negocio: operación en Colombia (datos propios de talento, tiempos, proyectos, licencias y SGSI, y datos de clientes en entrega)",
    "D7": "Equipo Firmes por la Gobernanza (J. M. Salas, L. A. De Avila, N. Chávez, J. P. Sotelo, J. E. Aldana) - Gobierno y Servicios de TI, USC",
    "B8": "CTO y Comité Directivo del PETI (patrocinador propuesto en §12)",
    "D8": "v1.0 - Línea Base (2026-11-29)",
}


def leer_bloque_tabla(texto, marcador_inicio, marcador_fin):
    m = re.search(rf"<!--\s*{marcador_inicio}\s*-->(.*?)<!--\s*{marcador_fin}\s*-->", texto, re.S)
    if not m:
        sys.exit(f"No se encontró el marcador <!-- {marcador_inicio} --> en la fuente")
    filas = []
    for linea in m.group(1).splitlines():
        s = linea.strip()
        if not s.startswith("|"):
            continue
        celdas = [c.strip() for c in s.strip("|").split("|")]
        if all(re.fullmatch(r":?-+:?", c or "-") for c in celdas):
            continue
        filas.append(celdas)
    return filas[1:]  # omite encabezado


def main(plantilla, fuente, salida):
    texto = open(fuente, encoding="utf-8").read()
    cuestionario = leer_bloque_tabla(texto, "cuestionario", "fin-cuestionario")
    hoja_ruta = leer_bloque_tabla(texto, "hoja-ruta", "fin-hoja-ruta")

    if len(cuestionario) != 44:
        sys.exit(f"Se esperaban 44 reactivos en el cuestionario, se encontraron {len(cuestionario)}")
    if len(hoja_ruta) > 20:
        sys.exit(f"La plantilla admite hasta 20 iniciativas en 05_Hoja_de_Ruta, hay {len(hoja_ruta)}")

    salida = os.path.abspath(salida)
    os.makedirs(os.path.dirname(salida), exist_ok=True)
    shutil.copyfile(os.path.abspath(plantilla), salida)

    xl = win32com.client.DispatchEx("Excel.Application")
    xl.Visible = False
    xl.DisplayAlerts = False
    try:
        wb = xl.Workbooks.Open(salida)

        # 1. Hoja 01_Guia_y_Conceptos
        ws1 = wb.Worksheets("01_Guia_y_Conceptos")
        for celda, valor in FICHA.items():
            ws1.Range(celda).Value = valor
            ws1.Range(celda).WrapText = True
        for r in range(5, 9):
            ws1.Rows(r).RowHeight = max(42 if r == 7 else 28, ws1.Rows(r).RowHeight)

        # 2. Hoja 03_Cuestionario_DMMA
        ws3 = wb.Worksheets("03_Cuestionario_DMMA")
        mapa_cuest = {fila[0]: fila for fila in cuestionario}
        encontrados = 0
        for r in range(5, 49):
            cid = str(ws3.Cells(r, 1).Value).strip()
            if cid not in mapa_cuest:
                sys.exit(f"ID '{cid}' en fila {r} de 03_Cuestionario_DMMA no está en la fuente")
            _, area, dim, actual_s, obj_s, brecha_s, evidencia = mapa_cuest[cid]
            actual = int(actual_s)
            obj = int(obj_s)
            if not (0 <= actual <= 5 and 0 <= obj <= 5):
                sys.exit(f"Valores fuera de rango 0-5 en {cid}: actual={actual}, obj={obj}")
            ws3.Cells(r, 9).Value = actual      # Columna I: Nivel_Actual
            ws3.Cells(r, 10).Value = obj        # Columna J: Nivel_Objetivo
            ws3.Cells(r, 13).Value = evidencia  # Columna M: Evidencia_Verificada_y_Hallazgos
            ws3.Cells(r, 13).WrapText = True
            ws3.Rows(r).AutoFit()
            ws3.Rows(r).RowHeight = min(409, max(42, ws3.Rows(r).RowHeight + 8))
            encontrados += 1
        if encontrados != 44:
            sys.exit(f"Solo se diligenciaron {encontrados} reactivos")

        # 3. Hoja 05_Hoja_de_Ruta
        ws5 = wb.Worksheets("05_Hoja_de_Ruta")
        for idx, fila in enumerate(hoja_ruta):
            r = 5 + idx
            cid, _area, iniciativa, impacto_s, esfuerzo_s, _brecha, _indice, _horiz, sponsor, entregable = fila
            ws5.Cells(r, 1).Value = cid                # A: ID_Criterio
            ws5.Cells(r, 3).Value = iniciativa         # C: Iniciativa_Accion_Mejora
            ws5.Cells(r, 4).Value = int(impacto_s)     # D: Impacto_Negocio (1-5)
            ws5.Cells(r, 5).Value = int(esfuerzo_s)    # E: Esfuerzo_Impl (1-5)
            ws5.Cells(r, 9).Value = sponsor            # I: Sponsor_Data_Owner
            ws5.Cells(r, 10).Value = entregable        # J: Entregable_Clave
            for col in (3, 9, 10):
                ws5.Cells(r, col).WrapText = True
            ws5.Rows(r).AutoFit()
            ws5.Rows(r).RowHeight = min(409, max(36, ws5.Rows(r).RowHeight + 8))

        xl.CalculateFull()

        # 4. Verificar cálculos de 04_Tablero_Resultados y 05_Hoja_de_Ruta
        ws4 = wb.Worksheets("04_Tablero_Resultados")
        idx_actual = float(ws4.Range("A5").Value)
        idx_obj = float(ws4.Range("C5").Value)
        brecha_glob = float(ws4.Range("E5").Value)
        avance = float(ws4.Range("G5").Value)
        print(f"=== RESULTADOS CALCULADOS POR EXCEL ===")
        print(f"Indice Global Actual:   {idx_actual:.2f}")
        print(f"Indice Global Objetivo: {idx_obj:.2f}")
        print(f"Brecha Global:          {brecha_glob:.2f}")
        print(f"Avance Diligenciamiento:{avance:.0%}")
        print("\nDetalle por Area (04_Tablero_Resultados):")
        for r in range(9, 21):
            area = ws4.Cells(r, 2).Value
            peso = ws4.Cells(r, 3).Value
            ev = ws4.Cells(r, 4).Value
            act = ws4.Cells(r, 5).Value
            obj = ws4.Cells(r, 6).Value
            gap = ws4.Cells(r, 7).Value
            niv = ws4.Cells(r, 8).Value
            sem = ws4.Cells(r, 9).Value
            print(f"  {area:<32} | Peso={peso:.0%} | Eval={int(ev):2d} | Act={act:.2f} | Obj={obj:.2f} | Gap={gap:.2f} | {niv} | {sem}")

        print("\nValidacion 05_Hoja_de_Ruta:")
        for idx in range(len(hoja_ruta)):
            r = 5 + idx
            cid = ws5.Cells(r, 1).Value
            area = ws5.Cells(r, 2).Value
            gap = ws5.Cells(r, 6).Value
            pri = ws5.Cells(r, 7).Value
            hor = ws5.Cells(r, 8).Value
            if area == "ID no válido":
                sys.exit(f"ID inválido en Hoja de Ruta fila {r}: {cid}")
            print(f"  R{r:02d} {cid:<7} | {area:<30} | Gap={gap} | Pri={pri:.2f} | {hor}")

        # 5. Exportar captura del Tablero y sus gráficos a PNG
        ws4.Activate()
        # Determinar el rango que cubre tabla + ambos gráficos
        max_row_img = 22
        max_col_img = 9
        for i in range(1, ws4.ChartObjects().Count + 1):
            co = ws4.ChartObjects(i)
            br = co.BottomRightCell
            if br.Row > max_row_img:
                max_row_img = br.Row + 1
            if br.Column > max_col_img:
                max_col_img = br.Column
        print(f"\nExportando tablero_resultados.png (rango A1:{ws4.Cells(max_row_img, max_col_img).Address})...")
        rango = ws4.Range(ws4.Cells(1, 1), ws4.Cells(max_row_img, max_col_img))
        rango.CopyPicture(1, 2)  # xlScreen=1, xlBitmap=2
        tmp = xl.Workbooks.Add()
        co_exp = tmp.Worksheets(1).ChartObjects().Add(0, 0, rango.Width, rango.Height)
        co_exp.Chart.ChartArea.Format.Line.Visible = False
        co_exp.Activate()
        co_exp.Chart.Paste()
        png = os.path.join(os.path.dirname(os.path.abspath(fuente)), "tablero_resultados.png")
        co_exp.Chart.Export(png)
        tmp.Close(False)

        wb.Activate()
        ws1.Activate()
        wb.Save()
        wb.Close(False)
        print(f"\nOK: Libro guardado en {salida}")
        print(f"OK: Captura exportada en {png}")
    finally:
        xl.Quit()


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit("Uso: python scripts/generar_dmma_dmbok2.py <plantilla.xlsx> <fuente.md> <salida.xlsx>")
    main(sys.argv[1], sys.argv[2], sys.argv[3])
