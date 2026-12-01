# Evaluación de madurez de gestión de datos (DMMA, DAMA-DMBOK2): Perficient, operación en Colombia

<!-- Fuente del Word Proyecto_Gobernanza_Datos_DAMA_DMBOK2_Perficient_Colombia.docx y del libro diligenciado Matriz_DMMA_DMBOK2_Perficient_Colombia.xlsx. El script scripts/generar_dmma_dmbok2.py lee las tablas entre los marcadores "cuestionario" y "hoja-ruta", diligencia la plantilla del docente por Excel COM, verifica los promedios ponderados y exporta tablero_resultados.png junto a este archivo. -->

**Organización evaluada:** Perficient Inc., operación en Colombia. **Rol de quien evalúa:** equipo de arquitectura y gobernanza de TI del PETI 2026-2028 (trabajo académico). **Evaluadores:** Equipo Firmes por la Gobernanza (J. M. Salas, L. A. De Avila, N. Chávez, J. P. Sotelo, J. E. Aldana). **Fecha:** 29 de noviembre de 2026. **Horizonte de meta:** 24 meses (octubre de 2026 a septiembre de 2028, alineado al PETI Colombia v1.0). **Herramienta:** *Matriz de Evaluación de Madurez DMMA (DAMA-DMBOK2)*, entregada por el docente Jair Sanclemente Castro.

## Objetivo y alcance

Medir la madurez actual de la gestión de datos de la operación colombiana de Perficient con las once áreas de conocimiento del DAMA-DMBOK2 (capítulo 15, DMMA), identificar las brechas frente a un horizonte de 24 meses y definir la hoja de ruta del proyecto de gobernanza de datos.

El alcance es el mismo del PETI Colombia v1.0 (`perficient_peti_colombia_2026_2028.md`, §2.2): las células de entrega de ingeniería en Colombia y las herramientas de TI que la operación administra. Quedan por fuera los sistemas corporativos globales de Estados Unidos y los sistemas propios de los clientes, salvo los ambientes y pipelines operados bajo contrato, donde cualquier cambio requiere aprobación del cliente. Lo que viene de `PRV-001` describe una cuenta de cliente analizada, no una política general de Perficient; por confidencialidad, sus herramientas se nombran por categoría y no por marca.

## Cómo se diligenció la plantilla

La plantilla del docente trae cinco hojas: ficha e instrucciones (`01_Guia_y_Conceptos`), escala de madurez y fórmulas (`02_Escala_y_Conceptos`), 44 reactivos (`03_Cuestionario_DMMA`), tablero automático con gráficos (`04_Tablero_Resultados`) y hoja de ruta priorizada (`05_Hoja_de_Ruta`). Se siguieron las reglas de la propia plantilla y el mismo criterio de evidencia de las entregas anteriores:

| Regla | Aplicación en Perficient Colombia |
|---|---|
| Escala 0 a 5 | 0 = Ausencia de capacidad (0,00-0,49); 1 = Inicial / Ad-hoc (0,50-1,49); 2 = Repetible (1,50-2,49); 3 = Definido (2,50-3,49); 4 = Gestionado (3,50-4,49); 5 = Optimizado (4,50-5,00). |
| Regla de oro | Ningún criterio recibe nivel 3 o superior sin evidencia documental verificable y aprobada. Las prácticas informales o limitadas a la cuenta analizada (`PRV-001`) tienen techo de nivel 2. |
| Regla de dependencia | Ninguna área sostiene nivel 4 si Gobierno de Datos es menor a 2,50. En la línea base Gobierno de Datos obtiene 0,25 y ninguna área llega a 3; en el objetivo a 24 meses ningún área busca nivel 4, en coherencia con el diagnóstico de COBIT 2019 (techo de nivel 3 en dos años). |
| Triangulación | Se contrastó la vista de entrega técnica (Technical Lead, DevSecOps) con la de gestión (Product Manager, Line Manager, operaciones) a partir de `PRV-001` y las fuentes públicas (`PUB-001` a `PUB-035`). |
| Pesos de áreas | Se conservaron los pesos estratégicos de la plantilla (suman 100 %): Gobierno de Datos y Calidad de Datos pesan 15 % cada uno; Datos Maestros y Gestión de Metadatos, 10 % cada uno; el resto entre 6 % y 8 %. |

Ficha diligenciada en `01_Guia_y_Conceptos`:

| Campo | Valor |
|---|---|
| Nombre de la Organización | Perficient Inc. - Operación en Colombia (ejercicio académico) |
| Fecha de Evaluación | 2026-11-29 |
| Sector Económico / Industria | Consultoría en Tecnología, Ingeniería Digital e IA (Servicios TI / Nearshore) |
| Horizonte de Meta | 24 meses (octubre 2026 a septiembre 2028, PETI) |
| Alcance | Unidad de negocio: operación en Colombia (datos propios de talento, tiempos, proyectos, licencias y SGSI, y datos de clientes en entrega) |
| Líder / Consultor Evaluador | Equipo Firmes por la Gobernanza (J. M. Salas, L. A. De Avila, N. Chávez, J. P. Sotelo, J. E. Aldana) - Gobierno y Servicios de TI, USC |
| Patrocinador Ejecutivo (Sponsor) | CTO y Comité Directivo del PETI (patrocinador propuesto en §12) |
| Versión de Línea Base | v1.0 - Línea Base (2026-11-29) |

## Resultado consolidado (`04_Tablero_Resultados`)

La operación obtiene un **índice global de madurez actual de 0,83 sobre 5,00 (nivel 1, Inicial / Ad-hoc)** con los 44 reactivos evaluados (100 %). El objetivo a 24 meses queda en **2,63 (nivel 3, Definido)**, lo que deja una **brecha global ponderada de 1,80 puntos (Crítico)**. Siete áreas quedan en estado Crítico (brecha de 1,50 o más) y cuatro en Prioritario (entre 0,75 y 1,49).

| Eje funcional DAMA | Área de conocimiento | Peso | Eval. | Actual | Objetivo | Brecha | Nivel actual | Semáforo |
|---|---|---:|---:|---:|---:|---:|---|---|
| Eje Central | Gobierno de Datos | 15 % | 4 | 0,25 | 2,75 | 2,50 | 0 - Ausencia de Capacidad | Crítico |
| Planeación y Diseño | Arquitectura de Datos | 7 % | 4 | 1,00 | 2,75 | 1,75 | 1 - Inicial / Ad-hoc | Crítico |
| Planeación y Diseño | Modelamiento y Diseño | 7 % | 4 | 1,25 | 2,50 | 1,25 | 1 - Inicial / Ad-hoc | Prioritario |
| Planeación y Diseño | Almacenamiento y Operaciones | 7 % | 4 | 1,50 | 2,75 | 1,25 | 2 - Repetible | Prioritario |
| Habilitación y Mantenimiento | Datos Maestros y de Referencia | 10 % | 4 | 0,50 | 2,25 | 1,75 | 1 - Inicial / Ad-hoc | Crítico |
| Habilitación y Mantenimiento | Integración e Interoperabilidad | 7 % | 4 | 1,25 | 2,75 | 1,50 | 1 - Inicial / Ad-hoc | Crítico |
| Habilitación y Mantenimiento | Bodegas de Datos y BI | 8 % | 4 | 0,75 | 2,75 | 2,00 | 1 - Inicial / Ad-hoc | Crítico |
| Habilitación y Mantenimiento | Documentos y Contenidos | 6 % | 4 | 1,25 | 2,50 | 1,25 | 1 - Inicial / Ad-hoc | Prioritario |
| Actividades Fundamentales | Seguridad de Datos | 8 % | 4 | 2,25 | 3,00 | 0,75 | 2 - Repetible | Prioritario |
| Actividades Fundamentales | Gestión de Metadatos | 10 % | 4 | 0,00 | 2,50 | 2,50 | 0 - Ausencia de Capacidad | Crítico |
| Actividades Fundamentales | Calidad de Datos | 15 % | 4 | 0,50 | 2,50 | 2,00 | 1 - Inicial / Ad-hoc | Crítico |
| **TOTAL / PROMEDIO PONDERADO** | **11 Áreas de Conocimiento DMBOK2** | **100 %** | **44** | **0,83** | **2,63** | **1,80** | **1 - Inicial / Ad-hoc** | **Crítico** |

![Hoja 04_Tablero_Resultados con perfil radar y brechas por área](tablero_resultados.png)

### Lectura del resultado

El puntaje separa lo que Perficient ofrece a sus clientes de lo que tiene documentado en su operación interna en Colombia. La compañía cuenta con especializaciones de datos en Databricks (`PUB-006`, `PUB-007`), estado Premier con Snowflake (`PUB-008`), alianza con AWS (`PUB-021`) y Microsoft (`PUB-005`), y un líder de la subpráctica de datos en Medellín (`PUB-022`). Aun así, en la operación colombiana no hay Consejo de Gobierno de Datos, glosario de negocio, catálogo de metadatos, reglas de calidad ni plataforma de datos propia.

Dos áreas quedan en nivel 0: Gestión de Metadatos (0,00) y Gobierno de Datos (0,25). Datos Maestros (0,50) y Calidad de Datos (0,50) apenas entran en nivel 1. Como Gobierno y Calidad suman 30 % del peso total, explican buena parte del promedio de 0,83.

Seguridad de Datos es el área más alta (2,25, nivel 2) porque incluye el único reactivo en nivel 3 de toda la matriz (`DS-01`), respaldado por el SGSI certificado en ISO/IEC 27001:2022 (`PUB-002`). Sin embargo, al 29 de noviembre de 2026 ya pasaron las dos lecturas de la fecha publicada del certificado (11 de octubre y 10 de noviembre de 2026) y no hay confirmación pública de recertificación. Si el certificado venció sin renovación, `DS-01` baja a 2, Seguridad de Datos pasa a 2,00 y el índice global queda en 0,81 (sigue en nivel 1).

## Cuestionario DMMA (`03_Cuestionario_DMMA`)

Los 44 reactivos evaluados con su evidencia registrada en la columna M del libro:

<!-- cuestionario -->

| ID | Área de conocimiento | Dimensión | Actual | Objetivo | Brecha | Evidencia verificada y hallazgos |
|---|---|---|---:|---:|---:|---|
| DG-01 | Gobierno de Datos | Personas/Roles | 0 | 3 | 3 | No hay Consejo de Gobierno de Datos ni roles de Data Owner o Data Steward en Colombia (PETI §6.1, BRE-011; COBIT APO14 sin responsable). La cuenta analizada tiene roles de entrega, no de custodia de datos (PRV-001). |
| DG-02 | Gobierno de Datos | Proceso | 1 | 3 | 2 | Existen lineamientos de uso de IA y seguridad en la cuenta analizada (PRV-001) y políticas del SGSI ISO/IEC 27001 (PUB-002), pero no políticas aprobadas de propiedad, calidad y ciclo de vida del dato (BRE-001, BRE-016). |
| DG-03 | Gobierno de Datos | Artefactos | 0 | 3 | 3 | No existe Glosario Empresarial de Negocio ni flujo de aprobación de términos para la operación colombiana (INT-001). Cada célula usa definiciones del cliente (PRV-001). |
| DG-04 | Gobierno de Datos | Métricas | 0 | 2 | 2 | No se mide cumplimiento de políticas de datos ni ROI de gobierno (PETI §6.1, BRE-015; COBIT EDM02 en nivel 0; CEIPA indicadores digitales 2,0/10). Los tableros de los entregables del curso (4 y 16 de noviembre) operan con datos sintéticos (INT-001). |
| DA-01 | Arquitectura de Datos | Artefactos | 1 | 3 | 2 | No hay Modelo de Datos Empresarial (EDM) ni matriz CRUD de la operación (BRE-010, INT-001). Solo existen diagramas aislados por proyecto o cuenta de cliente (PRV-001, PRV-002). |
| DA-02 | Arquitectura de Datos | Proceso | 1 | 3 | 2 | El Technical Lead revisa arquitectura en su proyecto (PRV-001; COBIT APO03 en nivel 1), pero no hay comité de arquitectura de datos ni compuerta formal antes de aprobar herramientas (BRE-011). |
| DA-03 | Arquitectura de Datos | Tecnología | 2 | 3 | 1 | Hay alianzas con Databricks (PUB-006, PUB-007), Snowflake (PUB-008), AWS (PUB-021) y Microsoft (PUB-005), y herramientas estándar en la cuenta analizada (PRV-001), pero falta un blueprint aprobado en Colombia (BRE-010). |
| DA-04 | Arquitectura de Datos | Métricas | 0 | 2 | 2 | No se miden reutilización de componentes de datos, duplicidad de repositorios ni deuda técnica de arquitectura (INT-001; PETI §6.1). |
| DM-01 | Modelamiento y Diseño | Proceso | 2 | 3 | 1 | En proyectos de ingeniería y analítica se diseñan modelos de datos por sprint o entrega (PRV-001; PUB-006), según el cliente y la célula, sin estándar corporativo único (INT-001). |
| DM-02 | Modelamiento y Diseño | Artefactos | 1 | 3 | 2 | No hay guía de nomenclatura ni diccionarios técnicos sincronizados con producción en Colombia (INT-001). La documentación vive de forma desigual en wikis de la plataforma ALM (BRE-004, PRV-001). |
| DM-03 | Modelamiento y Diseño | Personas/Roles | 2 | 3 | 1 | En la cuenta analizada el Technical Lead revisa calidad técnica y cambios antes de pasar entre DEV, QA y PROD con aprobación del cliente (PRV-001; COBIT BAI06). Falta estándar común entre células (BRE-004). |
| DM-04 | Modelamiento y Diseño | Métricas | 0 | 1 | 1 | No se ejecutan auditorías periódicas de ingeniería inversa ni control de desviación entre esquemas productivos y modelos aprobados (INT-001). Sin proyecto en el PETI v1.0. |
| DSO-01 | Almacenamiento y Operaciones | Proceso | 2 | 3 | 1 | Los ambientes operan en nube pública en responsabilidad compartida con el cliente y controles del SGSI (PUB-002, PRV-001), pero no hay DRP propio ni actas de pruebas de restauración (COBIT DSS04 en riesgo alto). |
| DSO-02 | Almacenamiento y Operaciones | Artefactos | 1 | 3 | 2 | No se encontró matriz de retención, purga y archivado histórico alineada a la Ley 1581 de 2012 para los proyectos en Colombia (BRE-016, INT-001). |
| DSO-03 | Almacenamiento y Operaciones | Tecnología | 2 | 3 | 1 | En la cuenta analizada opera una plataforma de observabilidad con logs en DEV, QA y PROD (PRV-001), pero sin tableros estándar de objetivos de servicio ni control de costos de nube (BRE-013). |
| DSO-04 | Almacenamiento y Operaciones | Métricas | 1 | 2 | 1 | Existen acuerdos contractuales por cliente (PRV-001), pero no informes mensuales consolidados de SLAs de disponibilidad y respuesta de la operación (PETI §6.1, BRE-013; COBIT APO09 sin responsable). |
| MDM-01 | Datos Maestros y de Referencia | Artefactos | 1 | 3 | 2 | Se registran colaboradores, proyectos, cuentas y horas en el sistema de registro de tiempos y la plataforma ALM (PRV-001), pero no hay inventario de dominios maestros ni tablas de referencia únicas (BRE-010, BRE-012). |
| MDM-02 | Datos Maestros y de Referencia | Proceso | 0 | 2 | 2 | No existen reglas documentadas de coincidencia (Match), fusión (Merge) ni supervivencia para un registro dorado (INT-001). |
| MDM-03 | Datos Maestros y de Referencia | Tecnología | 1 | 2 | 1 | El sistema de registro de tiempos, la plataforma ALM y el servicio de pruebas de seguridad no comparten una fuente maestra y se concilian a mano (PETI §6.1, BRE-003, BRE-012; EIS pregunta 5.3 en No). |
| MDM-04 | Datos Maestros y de Referencia | Métricas | 0 | 2 | 2 | No se mide tasa de duplicidad ni completitud en entidades maestras de clientes, proyectos o colaboradores (INT-001). |
| DII-01 | Integración e Interoperabilidad | Tecnología | 1 | 3 | 2 | Aunque Perficient presta servicios de integración a clientes (PUB-006, PUB-021), en la cuenta analizada el paso de hallazgos de seguridad a la ALM y la conciliación de horas son manuales (PETI §6.1, BRE-003, BRE-012). |
| DII-02 | Integración e Interoperabilidad | Artefactos | 2 | 3 | 1 | En proyectos de software de clientes se versionan esquemas y contratos en la plataforma ALM (PRV-001), pero sin estándar corporativo entre células ni contratos para integraciones internas (BRE-004). |
| DII-03 | Integración e Interoperabilidad | Proceso | 1 | 3 | 2 | Los traspasos manuales entre seguridad, ALM y registro de tiempos carecen de reconciliación automática, reintentos y alertas de fallo (BRE-003, BRE-012). |
| DII-04 | Integración e Interoperabilidad | Métricas | 1 | 2 | 1 | Hay monitoreo de logs por ambiente en la cuenta analizada (PRV-001), pero sin tablero de latencia, volumen o tasa de éxito de integraciones internas (BRE-012, BRE-013). |
| DWBI-01 | Bodegas de Datos y BI | Artefactos | 1 | 3 | 2 | Perficient tiene alianzas con Databricks y Snowflake (PUB-006 a PUB-008) y subpráctica de datos en Medellín (PUB-022), pero internamente en Colombia no hay plataforma analítica gobernada ni KPIs certificados (BRE-010, BRE-015). |
| DWBI-02 | Bodegas de Datos y BI | Proceso | 1 | 3 | 2 | No hay ciclo formal de certificación de reportes internos ni conciliación automática entre horas registradas y entregas (BRE-012, INT-001). |
| DWBI-03 | Bodegas de Datos y BI | Personas/Roles | 1 | 3 | 2 | Hay sesiones informales de formación interna ("Chill & Learn", PUB-022) y formación en línea en la cuenta (PRV-001), pero sin modelo de autoservicio BI gobernado ni conjuntos de datos certificados (BRE-009, BRE-010). |
| DWBI-04 | Bodegas de Datos y BI | Métricas | 0 | 2 | 2 | No se mide adopción real de tableros analíticos ni se depuran reportes duplicados u obsoletos (INT-001). |
| DCM-01 | Documentos y Contenidos | Artefactos | 1 | 3 | 2 | No hay taxonomía documental ni tablas de retención aplicadas en Colombia (INT-001). Como empresa privada no está obligada a TRD del AGN, pero sí a conservar soportes legales y laborales; cada célula estructura su wiki en la ALM de forma distinta (BRE-004, PRV-001). |
| DCM-02 | Documentos y Contenidos | Tecnología | 2 | 3 | 1 | Se usan wikis y repositorios en la plataforma ALM con control de acceso por proyecto (PRV-001), pero sin metadatos obligatorios ni gestor documental central para soportes legales (BRE-004). |
| DCM-03 | Documentos y Contenidos | Proceso | 2 | 2 | 0 | Hay control de versiones en la ALM (PRV-001) y control documental del SGSI (PUB-002), pero sin procedimiento uniforme de firma digital y disposición final para toda la operación (INT-001). |
| DCM-04 | Documentos y Contenidos | Métricas | 0 | 2 | 2 | No se miden tiempos de recuperación de soportes críticos ni cumplimiento de retención legal documental en Colombia (INT-001). |
| DS-01 | Seguridad de Datos | Artefactos | 3 | 3 | 0 | SGSI certificado en ISO/IEC 27001:2022 (certificado ISMS-PE-101123, A-Lign, PUB-002), que exige clasificación de la información (Anexo A, 5.12-5.13). Pendiente confirmar recertificación tras las fechas publicadas de octubre/noviembre de 2026 (BRE-006, R02). |
| DS-02 | Seguridad de Datos | Tecnología | 2 | 3 | 1 | Ambientes DEV, QA y PROD separados, pruebas de seguridad continuas y controles del SGSI (PUB-002, PRV-001), pero sin evidencia de enmascaramiento uniforme en no productivos ni permisos como código para agentes de IA (BRE-008). |
| DS-03 | Seguridad de Datos | Proceso | 2 | 3 | 1 | El SGSI y las capacitaciones cubren privacidad general (PUB-002, PRV-001), pero falta registro por proyecto de transferencias internacionales y atención formal bajo Ley 1581 de 2012 (BRE-016, R04; DAT-01, DAT-03). |
| DS-04 | Seguridad de Datos | Métricas | 2 | 3 | 1 | El SGSI implica auditoría externa anual (PUB-002) y hay pruebas de seguridad externas (PRV-001), pero no hay evidencia pública de informe SOC 2 vigente ni métricas continuas de acceso privilegiado y exposición en IA (BRE-014, KPI-05 sin línea base). |
| MD-01 | Gestión de Metadatos | Tecnología | 0 | 3 | 3 | No existe Catálogo de Datos centralizado ni inventario de sistemas de IA y sus fuentes de datos en Colombia (PETI §6.1, BRE-002, BRE-010). La alianza con Snowflake (PUB-008) no demuestra uso interno. |
| MD-02 | Gestión de Metadatos | Artefactos | 0 | 3 | 3 | No está documentado el linaje de datos extremo a extremo desde fuentes origen hasta reportes o modelos de IA (BRE-002, BRE-010, INT-001). |
| MD-03 | Gestión de Metadatos | Proceso | 0 | 2 | 2 | La captura y actualización de metadatos no forma parte de los procesos de desarrollo ni de los pipelines de despliegue (BRE-004, BRE-007, INT-001). |
| MD-04 | Gestión de Metadatos | Métricas | 0 | 2 | 2 | No se mide el porcentaje de activos críticos con dueño, definición y linaje; la línea base del inventario de IA (KPI-08) es 0 % (PETI §10). |
| DQ-01 | Calidad de Datos | Proceso | 1 | 3 | 2 | Los errores de datos se corrigen de forma reactiva en células de mantenimiento o analítica por proyecto (PRV-001), sin perfilado estadístico ni análisis de causa raíz en origen a nivel de operación (INT-001). |
| DQ-02 | Calidad de Datos | Artefactos | 0 | 3 | 3 | No existe repositorio de reglas de calidad vinculadas a dimensiones DAMA (exactitud, completitud, unicidad) ni umbrales mínimos aprobados (INT-001; PETI §6.1). |
| DQ-03 | Calidad de Datos | Tecnología | 1 | 2 | 1 | Hay validaciones puntuales en software construido para clientes (PRV-001), pero la conciliación interna de horas y el traspaso de hallazgos de seguridad no tienen controles automatizados (BRE-003, BRE-012). |
| DQ-04 | Calidad de Datos | Métricas | 0 | 2 | 2 | No se publica un tablero periódico de salud de datos (Data Quality Scorecard) ni se siguen tendencias de calidad en comité (PETI §6.1, INT-001). |

<!-- fin-cuestionario -->

## Comparación con los diagnósticos anteriores

Todos los diagnósticos aplicados sobre la operación colombiana apuntan al mismo patrón: los equipos entregan lo que el cliente vigila y el SGSI sostiene la seguridad básica, mientras el gobierno, los datos y la medición siguen en nivel inicial.

| Diagnóstico | Fecha | Resultado | Hallazgo en datos y gobierno |
|---|---|---|---|
| Diagnóstico BSC de gestión y gobierno de TI | 22 de octubre de 2026 | 182 de 400 (45,5 %) | Procesos internos (3,7) y financiera (3,5) son los más bajos. |
| Herramienta de madurez digital del MinTIC | 4 de noviembre de 2026 | 2,23, nivel 2 "Iniciando" (de 4) | Esquema organizacional y datos para decidir en 1. |
| Diagnóstico de madurez digital de CEIPA | 4 de noviembre de 2026 | Nivel 2, básico (de 5) | Dirección y evaluación digital en 2,8 de 10. |
| Autoevaluación de gobierno de TI (EIS) | 16 de noviembre de 2026 | 21 de 62 (33,9 %), nivel 1 "Inicial" | Pregunta 5.3 (datos estandarizados entre aplicaciones) en "No". |
| Diagnósticos COBIT 2019 | 16 de noviembre de 2026 | Capacidad 1,23 de 5 (objetivo 2,48; techo 3) | `APO14 Gestionar los datos` en riesgo alto (20), capacidad 1 y sin responsable. |
| Matriz DMMA (DAMA-DMBOK2) | 29 de noviembre de 2026 | 0,83 de 5, nivel 1 (objetivo 2,63) | Metadatos (0,00) y Gobierno de Datos (0,25) bloquean el resto de áreas. |

## Estructura propuesta de gobierno de datos

Para no duplicar instancias sobre el PETI Colombia v1.0 (§12), el gobierno de datos se incorpora a los comités ya propuestos y a los indicadores de datos e IA ya formulados en el tablero ISO/IEC 38500:2024 (`DAT-01`, `DAT-02`, `DAT-03`, `IA-01`, `IA-02`, `KPI-06`, `KPI-08`):

| Rol o instancia (propuesto) | Quién participa | Cadencia | Función sobre los datos |
|---|---|---|---|
| Consejo de Gobierno de Datos (dentro del Comité Directivo del PETI) | CTO, CISO, Operaciones, Entrega y Legal | Trimestral | Aprueba el Estatuto de Gobierno de Datos, políticas de datos y Ley 1581, umbrales de calidad y riesgo residual. |
| Comité Táctico de Datos (dentro del Comité Táctico de TI) | Arquitectura de Datos, CoE de IA, DevSecOps, Technical Leads y Stewards | Mensual | Revisa calidad de datos, aprueba términos del glosario, coordina integraciones y sigue el catálogo de metadatos. |
| Data Owners | Líderes de Operaciones, Talento Humano, Entrega/PM y CISO | Permanente | Responden por la definición, clasificación, calidad, acceso y cumplimiento legal de su dominio (tiempos/proyectos, colaboradores, cuentas, seguridad/IA). |
| Business Data Stewards | Product Managers y analistas funcionales | Continua | Mantienen el Glosario Empresarial de Negocio, definen reglas de calidad DAMA y validan reportes certificados. |
| Technical Data Stewards | Arquitectos de datos, SRE, DevSecOps y Technical Leads | Continua | Aplican controles en pipelines, catálogo de metadatos, linaje, retención, enmascaramiento y reglas Match/Merge. |

## Hoja de ruta priorizada (`05_Hoja_de_Ruta`)

Las 18 iniciativas siguientes cubren las once áreas de conocimiento y corresponden exactamente a las filas 5 a 22 de `05_Hoja_de_Ruta`. La plantilla calcula el índice de prioridad con `(Impacto × Brecha) / Esfuerzo` y ubica cada acción en Q1 Quick Win (>= 4,0), Q2-Q3 Estructural (2,2 a 3,99) o Q4-Q6 Transformación (< 2,2).

<!-- hoja-ruta -->

| ID Criterio | Área de conocimiento | Iniciativa / acción de mejora | Impacto | Esfuerzo | Brecha | Índice | Horizonte recomendado | Sponsor / Data Owner | Entregable clave |
|---|---|---|---:|---:|---:|---:|---|---|---|
| DG-01 | Gobierno de Datos | Constituir el Consejo de Gobierno de Datos dentro del Comité Directivo del PETI y designar Data Owners y Stewards por dominio (adelantar P2.8 a fase 1) | 5 | 2 | 3 | 7,50 | Q1 - Quick Win (0-3 meses) | CTO y Comité Directivo del PETI | Acta de constitución, Estatuto (Charter) y matriz RACI de datos |
| DG-03 | Gobierno de Datos | Publicar el Glosario Empresarial de Negocio con definiciones únicas para los indicadores del PETI y de datos (KPI-01 a KPI-14, DAT-01 a DAT-03) | 4 | 2 | 3 | 6,00 | Q1 - Quick Win (0-3 meses) | CTO y Business Data Stewards | Glosario de negocio publicado con flujo de aprobación |
| DG-02 | Gobierno de Datos | Aprobar la política de gobierno de datos e IA responsable para la operación colombiana (P1.2, P1.9) | 5 | 2 | 2 | 5,00 | Q1 - Quick Win (0-3 meses) | CISO y CTO | Política de gobierno de datos y Manual de IA responsable aprobados |
| DS-03 | Seguridad de Datos | Emitir concepto legal, registro de transferencias internacionales y atención de solicitudes de titulares bajo la Ley 1581 de 2012 (P1.9, DAT-01, DAT-03) | 5 | 1 | 1 | 5,00 | Q1 - Quick Win (0-3 meses) | CISO y Legal | Concepto legal, registro de transferencias y procedimiento de titulares |
| MD-01 | Gestión de Metadatos | Levantar el inventario inicial de sistemas de IA y activos de datos críticos por célula como base del catálogo (P1.3, KPI-08, DAT-02) | 5 | 3 | 3 | 5,00 | Q1 - Quick Win (0-3 meses) | Arquitectura de Datos y CoE de IA | Inventario de sistemas de IA y activos de datos con dueños |
| DQ-02 | Calidad de Datos | Definir el repositorio estándar de reglas de calidad (exactitud, completitud, unicidad) y umbrales mínimos para dominios internos | 4 | 3 | 3 | 4,00 | Q1 - Quick Win (0-3 meses) | Data Owners y Data Stewards | Catálogo de reglas de calidad DAMA y umbrales aprobados |
| DM-02 | Modelamiento y Diseño | Publicar guía de nomenclatura y diccionarios técnicos dentro de las plantillas homologadas de la plataforma ALM (P2.1) | 3 | 2 | 2 | 3,00 | Q2-Q3 - Estructural (4-9 meses) | Technical Leads y Arquitectura de Datos | Guía de estándares de modelado y diccionarios técnicos |
| DCM-01 | Documentos y Contenidos | Homologar la taxonomía documental de la ALM y definir tiempos de retención para soportes legales y laborales (P2.1, P1.9) | 3 | 2 | 2 | 3,00 | Q2-Q3 - Estructural (4-9 meses) | Technical Leads y Operaciones | Plantillas ALM con taxonomía común y matriz de retención documental |
| DG-04 | Gobierno de Datos | Conectar a datos reales el tablero de indicadores de gobierno de datos, IA y TI del Comité (evolución del tablero ISO 38500 y P2.8) | 4 | 3 | 2 | 2,67 | Q2-Q3 - Estructural (4-9 meses) | CTO y Comité Táctico de TI | Tablero de gobierno en producción con cifras reales |
| DII-01 | Integración e Interoperabilidad | Automatizar el paso de hallazgos de seguridad a la ALM y la conciliación de horas eliminando cargas manuales (P2.2, P2.4, KPI-05, KPI-06) | 4 | 3 | 2 | 2,67 | Q2-Q3 - Estructural (4-9 meses) | DevSecOps y Operaciones | Conectores automatizados y tablero de conciliación |
| DA-01 | Arquitectura de Datos | Elaborar el Modelo de Datos Empresarial (EDM), matriz CRUD, blueprint tecnológico y compuerta formal de revisión de arquitectura | 4 | 3 | 2 | 2,67 | Q2-Q3 - Estructural (4-9 meses) | Arquitectura Empresarial | Modelo EDM vigente, blueprint y checklist de pase |
| DSO-02 | Almacenamiento y Operaciones | Definir matriz ejecutable de retención y purga, plan de continuidad (DRP) con pruebas de restauración y tableros SLO/FinOps (P2.5, P2.6, P2.7, DSS04) | 4 | 3 | 2 | 2,67 | Q2-Q3 - Estructural (4-9 meses) | Arquitectura de Nube, SRE y FinOps | Matriz de retención, actas de prueba DRP y tableros SLO/FinOps |
| DS-02 | Seguridad de Datos | Desplegar permisos como código para agentes de IA y protocolo de enmascaramiento de datos en ambientes DEV y QA (P1.4, P2.3, IA-02) | 5 | 2 | 1 | 2,50 | Q2-Q3 - Estructural (4-9 meses) | CISO y DevSecOps | Controles de permisos para agentes y guía de enmascaramiento |
| DWBI-01 | Bodegas de Datos y BI | Desplegar plataforma de datos y catálogo unificados con modelos conformados y reportes certificados (P3.5, DAT-02) | 5 | 5 | 2 | 2,00 | Q4-Q6 - Transformación (10-18 meses) | Arquitectura de Datos y CoE de IA | Plataforma analítica en producción y catálogo de reportes |
| MD-02 | Gestión de Metadatos | Documentar el linaje de datos extremo a extremo e integrar la captura de metadatos en pipelines de despliegue (P3.5, P2.3) | 3 | 5 | 3 | 1,80 | Q4-Q6 - Transformación (10-18 meses) | Arquitectura de Datos | Catálogo operativo con mapas de linaje horizontal y vertical |
| DS-04 | Seguridad de Datos | Confirmar recertificación ISO/IEC 27001 (P1.1), obtener informe SOC 2 tipo II con controles de IA (P4.1) y revisar logs de acceso privilegiado | 5 | 3 | 1 | 1,67 | Q4-Q6 - Transformación (10-18 meses) | CISO | Certificado ISO vigente, informe SOC 2 sin salvedades y reporte de accesos |
| MDM-01 | Datos Maestros y de Referencia | Definir catálogos de datos de referencia únicos y reglas Match/Merge para cuentas, proyectos y colaboradores | 3 | 4 | 2 | 1,50 | Q4-Q6 - Transformación (10-18 meses) | Arquitectura de Datos y Operaciones | Catálogos de referencia, reglas Match/Merge y medición de duplicidad |
| DQ-04 | Calidad de Datos | Automatizar perfilado de datos en integraciones y publicar un Data Quality Scorecard mensual para revisión del Comité (P3.5) | 3 | 4 | 2 | 1,50 | Q4-Q6 - Transformación (10-18 meses) | Data Stewards y Comité Táctico de TI | Controles de calidad en ETL y Data Quality Scorecard mensual |

<!-- fin-hoja-ruta -->

## Vacíos que deja el PETI Colombia v1.0

Al cruzar las 18 iniciativas con los 25 proyectos del PETI Colombia v1.0, trece se apoyan en proyectos ya definidos (`P1.1` a `P4.1`), pero cinco temas de datos no tenían cobertura y quedan propuestos para la versión 1.1 del PETI:

1. Adelantar `P2.8` a la fase 1 para constituir el comité y los roles de gobierno de datos desde el inicio (misma recomendación de BSC, MinTIC, EIS y COBIT 2019).
2. Incorporar el Glosario Empresarial de Negocio (`DG-03`).
3. Agregar catálogos de referencia y reglas Match/Merge para datos maestros internos (`MDM-01`, `MDM-02`).
4. Incluir reglas formales de calidad de datos, perfilado y Data Quality Scorecard (`DQ-01` a `DQ-04`), además de los indicadores `DAT-01` a `DAT-03` ya usados en el tablero ISO 38500.
5. Cubrir la retención de soportes legales y laborales (Ley 1581) y el plan de continuidad probado (`DCM-01`, `DSO-01`, `DSO-02`, que coincide con `DSS04` de COBIT 2019).

## Límites

- Las calificaciones son valoración académica del equipo (`INT-001`). En una auditoría real se aplicaría el cuestionario por separado a líderes de negocio y de TI para registrar discrepancias mayores a 1,0 punto, como indica el Paso 4 de la guía.
- Lo tomado de `PRV-001` describe una cuenta de cliente y no puede generalizarse a toda la operación colombiana ni a políticas corporativas de Perficient.
- Un nivel 0 o 1 indica ausencia de evidencia verificable en el repositorio; Perficient puede operar controles corporativos de datos, retención o continuidad desde Estados Unidos que no son visibles en este alcance.
- El puntaje de `DS-01` (nivel 3) supone vigencia del SGSI certificado en ISO/IEC 27001 (`PUB-002`), pendiente de confirmación pública tras octubre/noviembre de 2026.

## Referencias

- DAMA International. (2017). *DAMA-DMBOK: Data Management Body of Knowledge* (2.ª ed.). Technics Publications.
- Congreso de la República de Colombia. (2012). *Ley Estatutaria 1581 de 2012* y *Decreto 1377 de 2013*.
- Equipo Firmes por la Gobernanza. (2026). *PETI Colombia v1.0*, *Registro de evidencias v1.5*, *Autoevaluación de gobierno de TI (EIS)*, *Diagnósticos COBIT 2019* y *Dashboard ISO/IEC 38500:2024* (`docs/`).
- ISO/IEC. (2022). *ISO/IEC 27001:2022*; (2023) *ISO/IEC 42001:2023*; (2024) *ISO/IEC 38500:2024* (`PUB-026`).
- ISACA. (2018). *COBIT 2019 Framework: Introduction and Methodology* (`PUB-031`, `PUB-032`).
