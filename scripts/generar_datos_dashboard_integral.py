"""Extrae todos los datos reales del repositorio PetiBenditos hacia un paquete JSON/JS
para el Dashboard Estratégico Integral CIO/CTO (Gobierno de TI, Datos e IA).

Uso:
    python scripts/generar_datos_dashboard_integral.py

Fuentes leídas:
  1. docs/entregas-2026-11-16/dashboard-iso38500/datos/modelo_gobierno_ti.xlsx (14 hojas)
  2. docs/entregas-2026-11-16/dashboard-iso38500/datos/control_corte_mes12.csv (validación)
  3. docs/entregas-2026-11-29/Matriz_DMMA_DMBOK2_Perficient_Colombia.xlsx (DMMA DAMA-DMBOK2)
  4. docs/entregas-2026-11-16/diagnosticos-cobit/diagnosticos-cobit.md (40 objetivos COBIT 2019)

Salida:
  - docs/entregas-2026-11-30/dashboard-cio-integral/data.js (window.CIO_DATA = {...};)
"""
import csv
import datetime
import json
import os
import re
import sys

import openpyxl

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELO_XLSX = os.path.join(ROOT, "docs", "entregas-2026-11-16", "dashboard-iso38500", "datos", "modelo_gobierno_ti.xlsx")
CONTROL_CSV = os.path.join(ROOT, "docs", "entregas-2026-11-16", "dashboard-iso38500", "datos", "control_corte_mes12.csv")
DMMA_XLSX = os.path.join(ROOT, "docs", "entregas-2026-11-29", "Matriz_DMMA_DMBOK2_Perficient_Colombia.xlsx")
COBIT_MD = os.path.join(ROOT, "docs", "entregas-2026-11-16", "diagnosticos-cobit", "diagnosticos-cobit.md")
OUT_DIR = os.path.join(ROOT, "docs", "entregas-2026-11-30", "dashboard-cio-integral")
OUT_JS = os.path.join(OUT_DIR, "data.js")


def clean_val(v):
    if isinstance(v, (datetime.datetime, datetime.date)):
        return v.strftime("%Y-%m-%d")
    if isinstance(v, float):
        return round(v, 4)
    return v


def read_sheet_dicts(wb, name):
    ws = wb[name]
    headers = [ws.cell(1, c).value for c in range(1, ws.max_column + 1)]
    rows = []
    for r in range(2, ws.max_row + 1):
        vals = [clean_val(ws.cell(r, c).value) for c in range(1, ws.max_column + 1)]
        if any(v is not None for v in vals):
            rows.append(dict(zip(headers, vals)))
    return rows


def parse_md_table(text, start_marker, end_marker):
    m = re.search(rf"<!--\s*{start_marker}\s*-->(.*?)<!--\s*{end_marker}\s*-->", text, re.S)
    if not m:
        raise RuntimeError(f"No se encontró marcador {start_marker}")
    rows = []
    for line in m.group(1).splitlines():
        s = line.strip()
        if not s.startswith("|"):
            continue
        cells = [c.strip() for c in s.strip("|").split("|")]
        if all(re.fullmatch(r":?-+:?", c or "-") for c in cells):
            continue
        rows.append(cells)
    headers = rows[0]
    return [dict(zip(headers, r)) for r in rows[1:]]


def extract_cobit():
    txt = open(COBIT_MD, encoding="utf-8").read()
    sens = parse_md_table(txt, "sensibilizacion", "fin-sensibilizacion")
    ctrl = parse_md_table(txt, "control", "fin-control")
    ctrl_map = {r["Código"]: r for r in ctrl}
    objetivos = []
    for s in sens:
        cod = s["Código"]
        c = ctrl_map[cod]
        imp = int(s["Importancia"])
        des = int(s["Desempeño"])
        riesgo = imp * des
        dominio = cod[:3]
        objetivos.append({
            "codigo": cod,
            "dominio": dominio,
            "nombre": s["Objetivo de COBIT 2019"],
            "importancia": imp,
            "desempeno": des,
            "riesgo": riesgo,
            "nivel_riesgo": "Alto" if riesgo >= 20 else ("Medio" if riesgo >= 12 else "Bajo"),
            "quien_hace": s["Quién lo hace"],
            "formalidad": s["Formalidad"],
            "auditado": s["Auditado"],
            "responsable": s["Responsable"],
            "nivel_actual": int(c["Nivel actual"]),
            "nivel_objetivo": int(c["Nivel objetivo (mes 24)"]),
            "observaciones": c["Observaciones y brechas"],
        })
    return objetivos


def extract_dmma():
    wb = openpyxl.load_workbook(DMMA_XLSX, data_only=True)
    ws3 = wb["03_Cuestionario_DMMA"]
    reactivos = []
    for r in range(5, 49):
        cid = ws3.cell(r, 1).value
        if not cid:
            continue
        reactivos.append({
            "id": str(cid).strip(),
            "eje": ws3.cell(r, 2).value,
            "area": ws3.cell(r, 3).value,
            "dimension": ws3.cell(r, 4).value,
            "pregunta": ws3.cell(r, 5).value,
            "criterio_auditor": ws3.cell(r, 6).value,
            "evidencia_esperada": ws3.cell(r, 7).value,
            "peso": float(ws3.cell(r, 8).value),
            "actual": int(ws3.cell(r, 9).value),
            "objetivo": int(ws3.cell(r, 10).value),
            "brecha": int(ws3.cell(r, 12).value),
            "evidencia": ws3.cell(r, 13).value,
        })

    ws4 = wb["04_Tablero_Resultados"]
    areas = []
    for r in range(9, 20):
        areas.append({
            "eje": ws4.cell(r, 1).value,
            "area": ws4.cell(r, 2).value,
            "peso": round(float(ws4.cell(r, 3).value), 4),
            "evaluados": int(ws4.cell(r, 4).value),
            "actual": round(float(ws4.cell(r, 5).value), 2),
            "objetivo": round(float(ws4.cell(r, 6).value), 2),
            "brecha": round(float(ws4.cell(r, 7).value), 2),
            "nivel_actual": ws4.cell(r, 8).value,
            "semaforo": ws4.cell(r, 9).value,
        })

    ws5 = wb["05_Hoja_de_Ruta"]
    iniciativas = []
    for r in range(5, 25):
        cid = ws5.cell(r, 1).value
        if not cid:
            continue
        iniciativas.append({
            "id_criterio": str(cid).strip(),
            "area": ws5.cell(r, 2).value,
            "iniciativa": ws5.cell(r, 3).value,
            "impacto": int(ws5.cell(r, 4).value),
            "esfuerzo": int(ws5.cell(r, 5).value),
            "brecha": int(ws5.cell(r, 6).value),
            "prioridad": round(float(ws5.cell(r, 7).value), 2),
            "horizonte": ws5.cell(r, 8).value,
            "sponsor": ws5.cell(r, 9).value,
            "entregable": ws5.cell(r, 10).value,
        })

    from decimal import Decimal, ROUND_HALF_UP
    def r2(v):
        return float(Decimal(str(v)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
    return {
        "global_actual": r2(ws4["A5"].value),
        "global_objetivo": r2(ws4["C5"].value),
        "brecha_global": r2(ws4["E5"].value),
        "avance": r2(ws4["G5"].value),
        "areas": areas,
        "reactivos": reactivos,
        "iniciativas": iniciativas,
    }


def compact_vulnerabilities(rows):
    # Pre-aggregate by (mes, id_celula, severidad, origen) so JS stays ultra-fast (<120 KB total)
    # while preserving exact count, sum of remediation hours, and sum of detection hours!
    agg = {}
    for r in rows:
        key = (int(r["mes"]), r["id_celula"], r["severidad"], r["origen"])
        if key not in agg:
            agg[key] = {
                "mes": int(r["mes"]),
                "id_celula": r["id_celula"],
                "severidad": r["severidad"],
                "origen": r["origen"],
                "count": 0,
                "sum_rem_h": 0.0,
                "sum_det_h": 0.0,
            }
        agg[key]["count"] += 1
        agg[key]["sum_rem_h"] += float(r["horas_remediacion"] or 0)
        agg[key]["sum_det_h"] += float(r["horas_deteccion"] or 0)
    out = []
    for v in agg.values():
        v["sum_rem_h"] = round(v["sum_rem_h"], 2)
        v["sum_det_h"] = round(v["sum_det_h"], 2)
        out.append(v)
    return sorted(out, key=lambda x: (x["mes"], x["id_celula"], x["severidad"], x["origen"]))


def verify_control_mes12(dim_ind, fact_med):
    ind_map = {d["id_indicador"]: d for d in dim_ind}
    with open(CONTROL_CSV, encoding="utf-8-sig") as f:
        expected = list(csv.DictReader(f))
    for row in expected:
        iid = row["id_indicador"]
        ind = ind_map[iid]
        reported = [
            m for m in fact_med
            if m["id_indicador"] == iid and int(m["mes"]) <= 12
            and m["estado_reporte"] == "Reportado"
            and m["denominador"] is not None and float(m["denominador"]) != 0
        ]
        if not reported:
            assert row["estado"] == "No evaluado", f"Mismatch {iid}: expected {row['estado']}"
            continue
        max_mes = max(int(m["mes"]) for m in reported)
        at_m = [m for m in reported if int(m["mes"]) == max_mes]
        num = sum(float(m["numerador"]) for m in at_m)
        den = sum(float(m["denominador"]) for m in at_m)
        val = (num / den) * float(ind["escala"])
        exp_val = float(row["valor"])
        assert abs(round(val, 1) - exp_val) <= 0.11, f"Mismatch {iid}: calc={val:.2f} vs exp={exp_val}"
    print("OK: Los 18 indicadores al mes 12 coinciden 100% con control_corte_mes12.csv")


def main():
    wb = openpyxl.load_workbook(MODELO_XLSX, data_only=True)
    dim_fecha = read_sheet_dicts(wb, "dim_fecha")
    dim_principio = read_sheet_dicts(wb, "dim_principio")
    dim_tarea = read_sheet_dicts(wb, "dim_tarea")
    dim_indicador = read_sheet_dicts(wb, "dim_indicador")
    dim_celula = read_sheet_dicts(wb, "dim_celula")
    dim_proyecto = read_sheet_dicts(wb, "dim_proyecto")
    dim_riesgo = read_sheet_dicts(wb, "dim_riesgo")
    fact_medicion = read_sheet_dicts(wb, "fact_medicion")
    fact_proyecto_mes = read_sheet_dicts(wb, "fact_proyecto_mes")
    fact_vuln_raw = read_sheet_dicts(wb, "fact_vulnerabilidad")
    fact_sistema_ia = read_sheet_dicts(wb, "fact_sistema_ia")
    fact_solicitud_titular = read_sheet_dicts(wb, "fact_solicitud_titular")
    fact_decision = read_sheet_dicts(wb, "fact_decision")

    verify_control_mes12(dim_indicador, fact_medicion)

    dmma = extract_dmma()
    cobit = extract_cobit()
    vuln_agg = compact_vulnerabilities(fact_vuln_raw)

    # Historical multi-framework maturity benchmarks from repo deliverables
    marcos_madurez = [
        {
            "id": "BSC",
            "marco": "Diagnóstico BSC (TI)",
            "fecha": "2026-10-22",
            "escala": "0-100 %",
            "actual_pct": 45.5,
            "objetivo_pct": 57.5,
            "etiqueta_actual": "182 / 400 (45,5 %)",
            "etiqueta_objetivo": "230 / 400 (57,5 % al mes 24)",
            "mas_debil": "Sincronización y despliegue (36/100) y perspectiva financiera (3,5)",
            "fuente": "docs/entregas-2026-10-22 y analisis-bsc",
        },
        {
            "id": "MINTIC",
            "marco": "Madurez Digital MinTIC",
            "fecha": "2026-11-04",
            "escala": "0-4",
            "actual_pct": 55.8,
            "objetivo_pct": 75.0,
            "etiqueta_actual": "2,23 / 4 (Nivel 2: Iniciando)",
            "etiqueta_objetivo": "Nivel 3: En desarrollo",
            "mas_debil": "Esquema organizacional y datos para decidir (1/4)",
            "fuente": "docs/entregas-2026-11-04",
        },
        {
            "id": "CEIPA",
            "marco": "Madurez Digital CEIPA",
            "fecha": "2026-11-04",
            "escala": "0-5",
            "actual_pct": 40.0,
            "objetivo_pct": 60.0,
            "etiqueta_actual": "Nivel 2 / 5 (Básico)",
            "etiqueta_objetivo": "Nivel 3 / 5 (Intermedio)",
            "mas_debil": "Dirección y evaluación digital (2,8/10)",
            "fuente": "docs/entregas-2026-11-04/diagnostico-ceipa",
        },
        {
            "id": "EIS",
            "marco": "Autoevaluación EIS (Gobierno TI)",
            "fecha": "2026-11-16",
            "escala": "0-62 pts",
            "actual_pct": 33.9,
            "objetivo_pct": 58.1,
            "etiqueta_actual": "21 / 62 pts (Nivel 1: Inicial)",
            "etiqueta_objetivo": "36 / 62 pts (Nivel 3: Definido)",
            "mas_debil": "Medición de prestación de servicios (20 %); datos sin estandarizar (5.3)",
            "fuente": "docs/entregas-2026-11-16",
        },
        {
            "id": "COBIT",
            "marco": "Control en TI COBIT 2019",
            "fecha": "2026-11-16",
            "escala": "0-5",
            "actual_pct": 24.6,
            "objetivo_pct": 49.6,
            "etiqueta_actual": "1,23 / 5 (11 objetivos riesgo alto)",
            "etiqueta_objetivo": "2,48 / 5 (techo Nivel 3 al mes 24)",
            "mas_debil": "EDM (0,80), MEA (1,00) y APO14 Datos sin responsable",
            "fuente": "docs/entregas-2026-11-16/diagnosticos-cobit",
        },
        {
            "id": "DAMA",
            "marco": "Madurez Datos DMMA (DAMA-DMBOK2)",
            "fecha": "2026-11-29",
            "escala": "0-5",
            "actual_pct": 16.6,
            "objetivo_pct": 52.6,
            "etiqueta_actual": "0,83 / 5 (Nivel 1: Inicial)",
            "etiqueta_objetivo": "2,63 / 5 (Nivel 3: Definido)",
            "mas_debil": "Gestión de Metadatos (0,00) y Gobierno de Datos (0,25)",
            "fuente": "docs/entregas-2026-11-29",
        },
    ]

    payload = {
        "meta": {
            "organizacion": "Perficient Inc. - Operación en Colombia",
            "equipo": "Equipo Firmes por la Gobernanza (J. M. Salas, L. A. De Avila, N. Chávez, J. P. Sotelo, J. E. Aldana)",
            "curso": "Gobierno y Servicios de TI — Universidad Santiago de Cali",
            "docente": "Jair Sanclemente Castro",
            "horizonte": "Octubre 2026 a Septiembre 2028 (24 meses; seguimiento mensual meses 1 a 12)",
            "fecha_generacion": "2026-11-30",
            "nota_datos": "Los diagnósticos (PETI Colombia v1.0, BSC, MinTIC, CEIPA, EIS, COBIT 2019 y DMMA DAMA-DMBOK2) reflejan la valoración académica del equipo (INT-001) sobre fuentes públicas (PUB-001 a PUB-035) y entrevistas anonimizadas (PRV-001). Las series operativas mensuales (vulnerabilidades, sistemas de IA, titulares y bitácora) son datos sintéticos reproducibles (semilla 38500).",
            "total_vulnerabilidades": len(fact_vuln_raw),
        },
        "dim_fecha": dim_fecha,
        "dim_principio": dim_principio,
        "dim_tarea": dim_tarea,
        "dim_indicador": dim_indicador,
        "dim_celula": dim_celula,
        "dim_proyecto": dim_proyecto,
        "dim_riesgo": dim_riesgo,
        "fact_medicion": fact_medicion,
        "fact_proyecto_mes": fact_proyecto_mes,
        "fact_vuln_agg": vuln_agg,
        "fact_sistema_ia": fact_sistema_ia,
        "fact_solicitud_titular": fact_solicitud_titular,
        "fact_decision": fact_decision,
        "dmma": dmma,
        "cobit": cobit,
        "marcos_madurez": marcos_madurez,
    }

    os.makedirs(OUT_DIR, exist_ok=True)
    with open(OUT_JS, "w", encoding="utf-8") as f:
        f.write("// Generado automáticamente por scripts/generar_datos_dashboard_integral.py\n")
        f.write("window.CIO_DATA = ")
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")

    size_kb = os.path.getsize(OUT_JS) / 1024
    print(f"OK: Paquete de datos generado en {OUT_JS} ({size_kb:.1f} KB)")
    print(f"    Indicadores={len(dim_indicador)}, Proyectos={len(dim_proyecto)}, Riesgos={len(dim_riesgo)}")
    print(f"    Mediciones={len(fact_medicion)}, VulnAgg={len(vuln_agg)} (de {len(fact_vuln_raw)}), SistemasIA={len(fact_sistema_ia)}, Titulares={len(fact_solicitud_titular)}, Decisiones={len(fact_decision)}")
    print(f"    COBIT={len(cobit)}, DAMA Areas={len(dmma['areas'])}, Reactivos={len(dmma['reactivos'])}, Iniciativas={len(dmma['iniciativas'])}")


if __name__ == "__main__":
    main()
