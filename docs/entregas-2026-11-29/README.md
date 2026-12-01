# Evaluación de madurez de gestión de datos (DMMA, DAMA-DMBOK2)

Entrega del curso Gobierno y Servicios de TI (Universidad Santiago de Cali, docente Jair Sanclemente Castro): "Cargar: Proyecto de Gobernanza de Datos (Basada en DAMA-DMBOK2) en la organización" (Unidad 5. Gobierno de Datos; cierre: 29 de noviembre de 2026, 23:59). Equipo Firmes por la Gobernanza (J. M. Salas, L. A. De Avila, N. Chávez, J. P. Sotelo, J. E. Aldana). Se basa en el PETI Colombia v1.0 ([perficient_peti_colombia_2026_2028.md](../perficient_peti_colombia_2026_2028.md)), los diagnósticos anteriores del curso ([BSC](../entregas-2026-10-22/README.md), [MinTIC y CEIPA](../entregas-2026-11-04/README.md), [EIS, COBIT 2019 y dashboard ISO 38500](../entregas-2026-11-16/README.md)) y el [registro de evidencias](../registro-de-evidencias.md).

| Archivo | Qué es |
|---|---|
| [Matriz_DMMA_DMBOK2_Perficient_Colombia.xlsx](Matriz_DMMA_DMBOK2_Perficient_Colombia.xlsx) | **Lo que se sube.** Plantilla del docente diligenciada por Excel COM: ficha de identificación (`01_Guia_y_Conceptos`), 44 reactivos con nivel actual, objetivo y evidencia (`03_Cuestionario_DMMA`), tablero automático con gráficos de radar y barras (`04_Tablero_Resultados`) y 18 iniciativas priorizadas en 3 olas (`05_Hoja_de_Ruta`). |
| [Proyecto_Gobernanza_Datos_DAMA_DMBOK2_Perficient_Colombia.docx](Proyecto_Gobernanza_Datos_DAMA_DMBOK2_Perficient_Colombia.docx) | **Lo que se sube (anexo / documento del proyecto).** Análisis en español: criterio de llenado, resultados con captura del tablero, 44 reactivos, comparación con los diagnósticos previos, estructura propuesta de gobierno de datos, hoja de ruta, vacíos del PETI v1.0 y límites. |
| [gobernanza-datos-dama-dmbok2.md](gobernanza-datos-dama-dmbok2.md) | Fuente en Markdown de ambos archivos. |
| `tablero_resultados.png` | Captura de `04_Tablero_Resultados` (tabla y gráficos Radar y Barras) exportada por el script; va dentro del Word. |
| [formato-docente/](formato-docente/) | Plantilla original del docente (`Matriz_Evaluacion_Madurez_DMMA_DMBOK2.xlsx`). |

## Resultado

| Área de conocimiento | Peso | Actual | Objetivo (24 m) | Brecha | Semáforo |
|---|---:|---:|---:|---:|---|
| Gobierno de Datos | 15 % | 0,25 | 2,75 | 2,50 | Crítico |
| Arquitectura de Datos | 7 % | 1,00 | 2,75 | 1,75 | Crítico |
| Modelamiento y Diseño | 7 % | 1,25 | 2,50 | 1,25 | Prioritario |
| Almacenamiento y Operaciones | 7 % | 1,50 | 2,75 | 1,25 | Prioritario |
| Datos Maestros y de Referencia | 10 % | 0,50 | 2,25 | 1,75 | Crítico |
| Integración e Interoperabilidad | 7 % | 1,25 | 2,75 | 1,50 | Crítico |
| Bodegas de Datos y BI | 8 % | 0,75 | 2,75 | 2,00 | Crítico |
| Documentos y Contenidos | 6 % | 1,25 | 2,50 | 1,25 | Prioritario |
| Seguridad de Datos | 8 % | 2,25 | 3,00 | 0,75 | Prioritario |
| Gestión de Metadatos | 10 % | 0,00 | 2,50 | 2,50 | Crítico |
| Calidad de Datos | 15 % | 0,50 | 2,50 | 2,00 | Crítico |
| **Total / Promedio ponderado** | **100 %** | **0,83** | **2,63** | **1,80** | **Crítico** |

- **Nivel global actual:** **1, Inicial / Ad-hoc** (0,83 de 5,00; 44 de 44 reactivos evaluados).
- **Nivel global objetivo (24 meses):** **3, Definido** (2,63 de 5,00), con techo de nivel 3 por área en coherencia con el diagnóstico de COBIT 2019 (objetivo 2,48; ninguno llega a 4).
- **Hoja de ruta (`05_Hoja_de_Ruta`):** 18 iniciativas que cubren las 11 áreas, ordenadas de mayor a menor Índice de Prioridad (`7,50` a `1,50`): 6 Quick Wins (Q1, 0-3 meses), 7 Estructurales (Q2-Q3, 4-9 meses) y 5 de Transformación (Q4-Q6, 10-18 meses).

## Criterios aplicados

- **Regla de oro documental:** ningún criterio supera nivel 2 sin evidencia documental verificable y aprobada (`DS-01` es el único reactivo en nivel 3, respaldado por ISO/IEC 27001 `PUB-002`). Donde no existe evidencia de práctica ni medición se calificó en nivel 0.
- **Regla de dependencia:** Gobierno de Datos actual (0,25 < 2,50) impide sostener nivel 4 en cualquier área; en el objetivo a 24 meses ninguna área supera nivel 3.
- **Alcance y confidencialidad:** el diagnóstico cubre la operación colombiana (datos propios de talento, tiempos, proyectos, licencias y SGSI, más datos de clientes procesados en la entrega). Las herramientas de la cuenta analizada (`PRV-001`) se nombran por categoría y no por marca.
- **Adecuación legal privada:** en `DCM-01` se deja explícito que Perficient, como empresa privada, no está obligada a Tablas de Retención Documental del Archivo General de la Nación (AGN), pero sí a definir retención de soportes legales, laborales y de datos personales bajo la Ley 1581 de 2012.
- **Conexión con entregas previas:** la hoja de ruta reutiliza los proyectos del PETI Colombia v1.0 (`P1.1` a `P4.1`) y los indicadores de datos e IA del tablero ISO/IEC 38500:2024 (`DAT-01` a `DAT-03`, `IA-02`, `KPI-05`, `KPI-06`, `KPI-08`).

## Cómo regenerar

```bash
python scripts/generar_dmma_dmbok2.py "docs/entregas-2026-11-29/formato-docente/Matriz_Evaluacion_Madurez_DMMA_DMBOK2.xlsx" "docs/entregas-2026-11-29/gobernanza-datos-dama-dmbok2.md" "docs/entregas-2026-11-29/Matriz_DMMA_DMBOK2_Perficient_Colombia.xlsx"
python scripts/md_a_docx_simple.py "docs/entregas-2026-11-29/gobernanza-datos-dama-dmbok2.md" "docs/entregas-2026-11-29/Proyecto_Gobernanza_Datos_DAMA_DMBOK2_Perficient_Colombia.docx" "Evaluación de madurez de gestión de datos (DMMA, DAMA-DMBOK2) — Perficient, operación en Colombia — Trabajo académico, Equipo Firmes por la Gobernanza"
```

Necesita Excel. El script llena la plantilla por COM (no con `openpyxl`) para conservar las validaciones de datos, el formato condicional y los dos gráficos de `04_Tablero_Resultados`.

## Pendientes

- Confirmar el estado vigente de la recertificación ISO/IEC 27001 (`PUB-002`): si venció sin renovación, `DS-01` baja a 2, Seguridad de Datos pasa a 2,00 y el índice global queda en 0,81 (sigue en nivel 1).
- Incorporar en la versión 1.1 del PETI Colombia los cinco vacíos de datos identificados: adelantar `P2.8` a fase 1, Glosario Empresarial de Negocio (`DG-03`), catálogos de referencia y reglas Match/Merge (`MDM-01`, `MDM-02`), reglas de calidad y Data Quality Scorecard (`DQ-01` a `DQ-04`), y retención documental con plan de continuidad probado (`DCM-01`, `DSO-01`, `DSO-02`).
