(() => {
  "use strict";

  const D = window.CIO_DATA;
  if (!D) {
    console.error("No se cargó window.CIO_DATA desde data.js");
    return;
  }

  const STORAGE_KEY = "petibenditos_cio_decisions_v1";

  const COLORS = {
    navy: "#1b3a5c",
    navySoft: "rgba(27, 58, 92, 0.16)",
    blue: "#2563eb",
    blueSoft: "rgba(37, 99, 235, 0.14)",
    ok: "#15803d",
    warn: "#d97706",
    bad: "#b91c1c",
    neutral: "#64748b",
    slateLight: "#cbd5e1",
  };

  const state = {
    tab: "panel-resumen",
    mes: 12,
    dominio: "Todos",
    celula: "TODAS",
    estadoKpi: "Todos",
    isoTask: null,
    proyectoEstado: "Todos",
    cobitDomain: null,
    cobitQuick: "Todos",
    damaArea: "Todas",
    damaOla: "Todas",
    damaSearch: "",
    iaFilter: "Todos",
    customDecisions: loadCustomDecisions(),
  };

  const charts = {};
  let dialogCharts = [];

  // Maps for fast lookup
  const fechaByMes = new Map(D.dim_fecha.map((f) => [f.mes, f]));
  const celulaById = new Map(D.dim_celula.map((c) => [c.id_celula, c]));
  const tareaById = new Map(D.dim_tarea.map((t) => [t.id_tarea, t]));
  const principioBySec = new Map(D.dim_principio.map((p) => [p.seccion, p]));
  const indById = new Map(D.dim_indicador.map((i) => [i.id_indicador, i]));
  const proyById = new Map(D.dim_proyecto.map((p) => [p.id_proyecto, p]));

  // --- Utilities ---
  function esc(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtNum(val, dec = 1) {
    if (val === null || val === undefined || Number.isNaN(val)) return "—";
    return Number(val).toLocaleString("es-CO", {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    });
  }

  function fmtValueWithUnit(val, unidad, isOpWithCellFilter = false) {
    if (val === null || val === undefined || Number.isNaN(val)) return "—";
    const r = Math.round(val * 10) / 10;
    const dec = Math.abs(r - Math.trunc(r)) < 0.001 ? 0 : 1;
    let txt;
    if (unidad === "%") txt = `${fmtNum(r, dec)} %`;
    else if (unidad === "h") txt = `${fmtNum(r, dec)} h`;
    else if (unidad === "sí/no") txt = r >= 1 ? "Sí" : "No";
    else txt = fmtNum(r, dec);
    return isOpWithCellFilter ? `${txt} · toda la op.` : txt;
  }

  function statusBadgeClass(status) {
    if (["Bueno", "Terminado", "Controlado", "Bajo", "Sí", "En plazo"].includes(status)) {
      if (status === "Bajo") return "badge-bad"; // KPI estado Bajo es malo; para riesgo usar riskBadgeClass
      return "badge-ok";
    }
    if (["Intermedio", "Prioritario", "En ejecución", "Medio"].includes(status)) return "badge-warn";
    if (["Atrasado", "Crítico", "No", "Fuera de plazo"].includes(status)) return "badge-bad";
    return "badge-neutral";
  }

  function riskBadgeClass(level) {
    if (level === "Alto") return "badge-bad";
    if (level === "Medio") return "badge-warn";
    if (level === "Bajo") return "badge-ok";
    return "badge-neutral";
  }

  function colorForKpiState(estado) {
    if (estado === "Bueno") return COLORS.ok;
    if (estado === "Intermedio") return COLORS.warn;
    if (estado === "Bajo") return COLORS.bad;
    return COLORS.neutral;
  }

  function loadCustomDecisions() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveCustomDecisions() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.customDecisions));
    } catch {
      // Ignore storage quota errors
    }
  }

  function destroyChart(id) {
    if (charts[id]) {
      charts[id].destroy();
      delete charts[id];
    }
  }

  function destroyDialogCharts() {
    for (const c of dialogCharts) c.destroy();
    dialogCharts = [];
  }

  // --- Exact DAX Calculation Engine (mirrors medidas.dax) ---
  function computeKpiAt(ind, corteMes, celulaFilter) {
    const isOp = ind.nivel === "Operación";
    const rows = D.fact_medicion.filter((m) => {
      if (m.id_indicador !== ind.id_indicador) return false;
      if (m.mes > corteMes) return false;
      if (m.estado_reporte !== "Reportado") return false;
      if (m.denominador === null || m.denominador === undefined || m.denominador === 0) return false;
      if (!isOp && celulaFilter !== "TODAS" && m.id_celula !== celulaFilter) return false;
      return true;
    });

    const meta = corteMes <= 12 ? ind.meta_mes12 : ind.meta_mes24;
    if (!rows.length) {
      return {
        ind,
        valor: null,
        meta,
        cumplimiento: null,
        estado: "No evaluado",
        mesUltimo: null,
        isOp,
      };
    }

    const mesUltimo = Math.max(...rows.map((r) => r.mes));
    const atM = rows.filter((r) => r.mes === mesUltimo);
    const num = atM.reduce((s, r) => s + Number(r.numerador || 0), 0);
    const den = atM.reduce((s, r) => s + Number(r.denominador || 0), 0);
    const valor = den !== 0 ? (num / den) * Number(ind.escala || 1) : null;

    let cumplimiento = null;
    if (valor !== null && meta !== null && meta !== undefined) {
      if (ind.sentido === "menor") {
        if (valor <= meta) cumplimiento = 100;
        else cumplimiento = meta === 0 ? 0 : Math.round((100 * meta / valor) * 10) / 10;
      } else {
        if (meta === 0) cumplimiento = valor >= 0 ? 100 : 0;
        else cumplimiento = Math.round(Math.max(0, Math.min(100, (100 * valor) / meta)) * 10) / 10;
      }
    }

    let estado = "No evaluado";
    if (cumplimiento !== null) {
      if (cumplimiento >= 95) estado = "Bueno";
      else if (cumplimiento > 70) estado = "Intermedio";
      else estado = "Bajo";
    }

    return { ind, valor, meta, cumplimiento, estado, mesUltimo, isOp };
  }

  function computeKpiSeries(ind, maxMes, celulaFilter) {
    const isOp = ind.nivel === "Operación";
    const labels = [];
    const values = [];
    const metas = [];
    for (let m = 1; m <= maxMes; m++) {
      const f = fechaByMes.get(m);
      labels.push(f ? f.etiqueta : `M${m}`);
      metas.push(m <= 12 ? ind.meta_mes12 : ind.meta_mes24);
      const atM = D.fact_medicion.filter((r) => {
        if (r.id_indicador !== ind.id_indicador || r.mes !== m) return false;
        if (r.estado_reporte !== "Reportado" || !r.denominador) return false;
        if (!isOp && celulaFilter !== "TODAS" && r.id_celula !== celulaFilter) return false;
        return true;
      });
      if (!atM.length) {
        values.push(null);
      } else {
        const num = atM.reduce((s, r) => s + Number(r.numerador || 0), 0);
        const den = atM.reduce((s, r) => s + Number(r.denominador || 0), 0);
        values.push(den ? Math.round(((num / den) * Number(ind.escala || 1)) * 10) / 10 : null);
      }
    }
    return { labels, values, metas };
  }

  function getFilteredKpiResults() {
    return D.dim_indicador
      .filter((ind) => state.dominio === "Todos" || ind.dominio === state.dominio)
      .filter((ind) => state.isoTask === null || ind.id_tarea === state.isoTask)
      .map((ind) => computeKpiAt(ind, state.mes, state.celula));
  }

  // --- Initialization ---
  function initControls() {
    // Mes selector (1..12)
    const selMes = document.getElementById("filter-mes");
    for (let m = 1; m <= 12; m++) {
      const f = fechaByMes.get(m);
      const opt = document.createElement("option");
      opt.value = String(m);
      opt.textContent = `Mes ${m} · ${f ? f.etiqueta : ""}`;
      if (m === state.mes) opt.selected = true;
      selMes.appendChild(opt);
    }

    selMes.addEventListener("change", () => {
      state.mes = Number(selMes.value);
      renderAll();
    });

    document.getElementById("btn-mes-prev").addEventListener("click", () => {
      if (state.mes > 1) {
        state.mes -= 1;
        selMes.value = String(state.mes);
        renderAll();
      }
    });

    document.getElementById("btn-mes-next").addEventListener("click", () => {
      if (state.mes < 12) {
        state.mes += 1;
        selMes.value = String(state.mes);
        renderAll();
      }
    });

    // Dominio segmented buttons
    document.querySelectorAll("#filter-dominio button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.dominio = btn.dataset.domain;
        document.querySelectorAll("#filter-dominio button").forEach((b) => {
          b.setAttribute("aria-pressed", String(b === btn));
        });
        renderAll();
      });
    });

    // Célula dropdown
    const selCel = document.getElementById("filter-celula");
    const optAll = document.createElement("option");
    optAll.value = "TODAS";
    optAll.textContent = "Todas las células (12)";
    selCel.appendChild(optAll);
    for (const c of D.dim_celula) {
      if (c.id_celula === "OPE") continue;
      const opt = document.createElement("option");
      opt.value = c.id_celula;
      opt.textContent = `${c.id_celula} · ${c.linea}`;
      selCel.appendChild(opt);
    }
    selCel.addEventListener("change", () => {
      state.celula = selCel.value;
      renderAll();
    });

    // Reset all filters
    document.getElementById("btn-reset-filters").addEventListener("click", resetAllFilters);

    // Methodology modal
    document.getElementById("btn-ficha-metodologia").addEventListener("click", openMethodologyModal);

    // Go to simulator button
    document.getElementById("btn-go-simulador").addEventListener("click", () => switchTab("panel-decisiones"));

    // Tabs (keyboard & click)
    const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => switchTab(tab.dataset.panel));
      tab.addEventListener("keydown", (e) => {
        const i = tabs.indexOf(tab);
        let next = null;
        if (e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
        else if (e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === "Home") next = tabs[0];
        else if (e.key === "End") next = tabs[tabs.length - 1];
        if (next) {
          e.preventDefault();
          next.focus();
          switchTab(next.dataset.panel);
        }
      });
    });

    // Sub-filters: Resumen KPI state
    document.querySelectorAll("#filter-estado-kpi button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.estadoKpi = btn.dataset.state;
        syncPressed("#filter-estado-kpi button", "state", state.estadoKpi);
        renderResumen();
        renderActiveChips();
      });
    });

    // Sub-filters: TI project state
    document.querySelectorAll("#filter-proyecto-estado button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.proyectoEstado = btn.dataset.pstate;
        syncPressed("#filter-proyecto-estado button", "pstate", state.proyectoEstado);
        renderTiTables();
        renderActiveChips();
      });
    });

    // Sub-filters: COBIT quick filter
    document.querySelectorAll("#filter-cobit-quick button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.cobitQuick = btn.dataset.cfilter;
        syncPressed("#filter-cobit-quick button", "cfilter", state.cobitQuick);
        renderCobitTable();
        renderActiveChips();
      });
    });

    // Sub-filters: DAMA area dropdown, search, ola
    const selDamaArea = document.getElementById("filter-dama-area");
    const optDAll = document.createElement("option");
    optDAll.value = "Todas";
    optDAll.textContent = "Todas las áreas (11)";
    selDamaArea.appendChild(optDAll);
    for (const a of D.dmma.areas) {
      const opt = document.createElement("option");
      opt.value = a.area;
      opt.textContent = `${a.area} (${fmtNum(a.actual, 2)})`;
      selDamaArea.appendChild(opt);
    }
    selDamaArea.addEventListener("change", () => {
      state.damaArea = selDamaArea.value;
      renderDatosTables();
      renderActiveChips();
    });

    document.getElementById("search-dama").addEventListener("input", (e) => {
      state.damaSearch = e.target.value.trim().toLowerCase();
      renderDatosTables();
    });

    document.querySelectorAll("#filter-dama-ola button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.damaOla = btn.dataset.ola;
        syncPressed("#filter-dama-ola button", "ola", state.damaOla);
        renderDatosTables();
        renderActiveChips();
      });
    });

    // Sub-filters: IA risk
    document.querySelectorAll("#filter-ia-riesgo button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.iaFilter = btn.dataset.iarisk;
        syncPressed("#filter-ia-riesgo button", "iarisk", state.iaFilter);
        renderIaTable();
        renderActiveChips();
      });
    });

    // Simulator controls
    ["sim-iso27001", "sim-adelantar-p28", "sim-choque-mttr", "sim-dama-ola"].forEach((id) => {
      document.getElementById(id).addEventListener("input", renderSimulador);
    });
    document.getElementById("btn-sim-reset").addEventListener("click", () => {
      document.getElementById("sim-iso27001").checked = true;
      document.getElementById("sim-adelantar-p28").checked = false;
      document.getElementById("sim-choque-mttr").checked = false;
      document.getElementById("sim-dama-ola").value = "0";
      renderSimulador();
    });

    // Decision form selects
    const decInd = document.getElementById("dec-indicador");
    decInd.innerHTML = `<option value="—">General / Transversal</option>` +
      D.dim_indicador.map((i) => `<option value="${esc(i.id_indicador)}">${esc(i.id_indicador)} · ${esc(i.nombre)}</option>`).join("");
    const decProy = document.getElementById("dec-proyecto");
    decProy.innerHTML = `<option value="—">Sin proyecto específico</option>` +
      D.dim_proyecto.map((p) => `<option value="${esc(p.id_proyecto)}">${esc(p.id_proyecto)} · ${esc(p.nombre)}</option>`).join("");

    document.getElementById("form-decision").addEventListener("submit", handleAddDecision);
    document.getElementById("btn-export-csv").addEventListener("click", exportDecisionsCsv);
    document.getElementById("btn-clear-custom-dec").addEventListener("click", () => {
      state.customDecisions = [];
      saveCustomDecisions();
      renderDecisionesTable();
    });

    // Native <dialog> light-dismiss fallback for browsers without closedBy
    const dlg = document.getElementById("detail-dialog");
    dlg.addEventListener("close", () => {
      destroyDialogCharts();
      dlg.returnValue = "";
    });
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e) => {
        const r = dlg.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let downOut = false;
      dlg.addEventListener("pointerdown", (e) => { downOut = outside(e); });
      dlg.addEventListener("pointerup", (e) => { if (downOut && outside(e)) dlg.close(); });
    }
  }

  function syncPressed(selector, dataKey, activeVal) {
    document.querySelectorAll(selector).forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset[dataKey] === activeVal));
    });
  }

  function switchTab(panelId) {
    state.tab = panelId;
    document.querySelectorAll('[role="tab"]').forEach((t) => {
      const active = t.dataset.panel === panelId;
      t.setAttribute("aria-selected", String(active));
      if (active) t.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
    document.querySelectorAll('[role="tabpanel"]').forEach((p) => {
      p.hidden = p.id !== panelId;
    });
    renderActivePanel();
  }

  function resetAllFilters() {
    state.mes = 12;
    state.dominio = "Todos";
    state.celula = "TODAS";
    state.estadoKpi = "Todos";
    state.isoTask = null;
    state.proyectoEstado = "Todos";
    state.cobitDomain = null;
    state.cobitQuick = "Todos";
    state.damaArea = "Todas";
    state.damaOla = "Todas";
    state.damaSearch = "";
    state.iaFilter = "Todos";

    document.getElementById("filter-mes").value = "12";
    document.getElementById("filter-celula").value = "TODAS";
    document.getElementById("filter-dama-area").value = "Todas";
    document.getElementById("search-dama").value = "";
    syncPressed("#filter-dominio button", "domain", "Todos");
    syncPressed("#filter-estado-kpi button", "state", "Todos");
    syncPressed("#filter-proyecto-estado button", "pstate", "Todos");
    syncPressed("#filter-cobit-quick button", "cfilter", "Todos");
    syncPressed("#filter-dama-ola button", "ola", "Todas");
    syncPressed("#filter-ia-riesgo button", "iarisk", "Todos");
    renderAll();
  }

  function renderActiveChips() {
    const chips = [];
    if (state.mes !== 12) chips.push({ label: `Corte: Mes ${state.mes}`, clear: () => { state.mes = 12; document.getElementById("filter-mes").value = "12"; } });
    if (state.dominio !== "Todos") chips.push({ label: `Dominio: ${state.dominio}`, clear: () => { state.dominio = "Todos"; syncPressed("#filter-dominio button", "domain", "Todos"); } });
    if (state.celula !== "TODAS") chips.push({ label: `Célula: ${state.celula}`, clear: () => { state.celula = "TODAS"; document.getElementById("filter-celula").value = "TODAS"; } });
    if (state.isoTask !== null) {
      const t = tareaById.get(state.isoTask);
      chips.push({ label: `Tarea ISO: ${t ? t.tarea : state.isoTask}`, clear: () => { state.isoTask = null; } });
    }
    if (state.estadoKpi !== "Todos") chips.push({ label: `Estado KPI: ${state.estadoKpi}`, clear: () => { state.estadoKpi = "Todos"; syncPressed("#filter-estado-kpi button", "state", "Todos"); } });
    if (state.cobitDomain) chips.push({ label: `COBIT: ${state.cobitDomain}`, clear: () => { state.cobitDomain = null; } });
    if (state.damaArea !== "Todas") chips.push({ label: `DAMA: ${state.damaArea}`, clear: () => { state.damaArea = "Todas"; document.getElementById("filter-dama-area").value = "Todas"; } });

    const container = document.getElementById("active-chips");
    container.innerHTML = "";
    for (const c of chips) {
      const span = document.createElement("span");
      span.className = "filter-chip";
      span.innerHTML = `${esc(c.label)} <button type="button" aria-label="Quitar filtro ${esc(c.label)}">×</button>`;
      span.querySelector("button").addEventListener("click", () => {
        c.clear();
        renderAll();
      });
      container.appendChild(span);
    }
    document.getElementById("btn-reset-filters").hidden = chips.length === 0;
  }

  function renderHeader() {
    const f = fechaByMes.get(state.mes);
    document.getElementById("hdr-corte-label").textContent = `Mes ${state.mes} · ${f ? f.etiqueta : ""}`;
    renderActiveChips();
  }

  function renderAll() {
    renderHeader();
    renderActivePanel();
  }

  function renderActivePanel() {
    if (state.tab === "panel-resumen") renderResumen();
    else if (state.tab === "panel-ti") renderTi();
    else if (state.tab === "panel-datos") renderDatos();
    else if (state.tab === "panel-ia") renderIa();
    else if (state.tab === "panel-decisiones") renderDecisiones();
  }

  // ======================================================================
  // PANEL 1: RESUMEN EJECUTIVO
  // ======================================================================
  function renderResumen() {
    const allRes = getFilteredKpiResults();
    const bueno = allRes.filter((r) => r.estado === "Bueno").length;
    const inter = allRes.filter((r) => r.estado === "Intermedio").length;
    const bajo = allRes.filter((r) => r.estado === "Bajo").length;
    const noev = allRes.filter((r) => r.estado === "No evaluado").length;

    const kpi01 = computeKpiAt(indById.get("KPI-01"), state.mes, "TODAS");
    const proyMes = D.fact_proyecto_mes.filter((p) => p.mes === state.mes);
    const term = proyMes.filter((p) => p.estado === "Terminado").length;
    const atras = proyMes.filter((p) => p.estado === "Atrasado").length;

    const riesgosAltos = D.dim_riesgo.filter((r) => r.nivel_corte === "Alto").length;

    const cardsEl = document.getElementById("resumen-cards");
    cardsEl.innerHTML = `
      <button type="button" class="kpi-card ${bajo >= 4 ? "accent-bad" : "accent-warn"}" data-action="filter-bajo">
        <span class="kpi-card-label">Salud de indicadores al corte</span>
        <span class="kpi-card-value">${bueno} B · ${inter} I · ${bajo} Bajo</span>
        <span class="kpi-card-sub">${noev} no evaluado(s) de ${allRes.length} visibles · Clic para ver los en Bajo</span>
      </button>
      <button type="button" class="kpi-card accent-navy" data-action="go-ti">
        <span class="kpi-card-label">Ejecución del PETI (KPI-01)</span>
        <span class="kpi-card-value">${fmtNum(kpi01.valor, 1)} %</span>
        <span class="kpi-card-sub">${term} de 25 proyectos terminados · ${atras} atrasado(s) · Meta: 55 %</span>
      </button>
      <button type="button" class="kpi-card accent-warn" data-action="go-datos">
        <span class="kpi-card-label">Madurez DAMA · COBIT · EIS</span>
        <span class="kpi-card-value">0,83 · 1,23 · 33,9 %</span>
        <span class="kpi-card-sub">Nivel 1 (Inicial) en los tres marcos · Meta 24m: Nivel 3</span>
      </button>
      <button type="button" class="kpi-card accent-bad" data-action="go-sim">
        <span class="kpi-card-label">Alertas y riesgos altos activos</span>
        <span class="kpi-card-value">${riesgosAltos} riesgos · ${bajo} KPIs</span>
        <span class="kpi-card-sub">R03 (MTTR crítico) y R06 (rotación) en Alto · Abrir simulador</span>
      </button>
    `;
    cardsEl.querySelector('[data-action="filter-bajo"]').addEventListener("click", () => {
      state.estadoKpi = state.estadoKpi === "Bajo" ? "Todos" : "Bajo";
      syncPressed("#filter-estado-kpi button", "state", state.estadoKpi);
      renderResumen();
      renderActiveChips();
    });
    cardsEl.querySelector('[data-action="go-ti"]').addEventListener("click", () => switchTab("panel-ti"));
    cardsEl.querySelector('[data-action="go-datos"]').addEventListener("click", () => switchTab("panel-datos"));
    cardsEl.querySelector('[data-action="go-sim"]').addEventListener("click", () => switchTab("panel-decisiones"));

    const visibleRes = allRes.filter((r) => state.estadoKpi === "Todos" || r.estado === state.estadoKpi);
    const sorted = [...visibleRes].sort((a, b) => (a.cumplimiento ?? -1) - (b.cumplimiento ?? -1));

    // Chart 1: Horizontal bar chart of KPI compliance
    destroyChart("chart-kpi-cumplimiento");
    charts["chart-kpi-cumplimiento"] = new Chart(document.getElementById("chart-kpi-cumplimiento"), {
      type: "bar",
      data: {
        labels: sorted.map((r) => `${r.ind.id_indicador} · ${r.ind.nombre}`),
        datasets: [{
          label: "Cumplimiento (%)",
          data: sorted.map((r) => r.cumplimiento ?? 0),
          backgroundColor: sorted.map((r) => colorForKpiState(r.estado)),
          borderRadius: 4,
          barThickness: 16,
        }],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elements) => {
          if (elements.length) openKpiDialog(sorted[elements[0].index].ind.id_indicador);
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const item = sorted[ctx.dataIndex];
                if (item.estado === "No evaluado") return "No evaluado al corte seleccionado";
                return `Cumplimiento: ${fmtNum(item.cumplimiento, 1)} % (Valor: ${fmtValueWithUnit(item.valor, item.ind.unidad)} / Meta: ${fmtValueWithUnit(item.meta, item.ind.unidad)})`;
              },
            },
          },
        },
        scales: {
          x: { min: 0, max: 105, ticks: { callback: (v) => `${v}%` }, grid: { color: "#eef2f6" } },
          y: { ticks: { font: { size: 11 } }, grid: { display: false } },
        },
      },
    });

    // Chart 2: Multi-framework maturity
    destroyChart("chart-marcos");
    charts["chart-marcos"] = new Chart(document.getElementById("chart-marcos"), {
      type: "bar",
      data: {
        labels: D.marcos_madurez.map((m) => m.marco),
        datasets: [
          {
            label: "Línea base (%)",
            data: D.marcos_madurez.map((m) => m.actual_pct),
            backgroundColor: COLORS.navy,
            borderRadius: 4,
          },
          {
            label: "Meta 24 meses (%)",
            data: D.marcos_madurez.map((m) => m.objetivo_pct),
            backgroundColor: "#93b4d8",
            borderRadius: 4,
          },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elements) => {
          if (elements.length) openFrameworkDialog(D.marcos_madurez[elements[0].index]);
        },
        plugins: {
          legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const m = D.marcos_madurez[ctx.dataIndex];
                return ctx.datasetIndex === 0 ? `Actual: ${m.etiqueta_actual}` : `Objetivo: ${m.etiqueta_objetivo}`;
              },
            },
          },
        },
        scales: {
          x: { min: 0, max: 100, ticks: { callback: (v) => `${v}%` }, grid: { color: "#eef2f6" } },
          y: { ticks: { font: { size: 11 } }, grid: { display: false } },
        },
      },
    });

    // Chart 3: Indicators by ISO 38500 Task
    const tareas = D.dim_tarea;
    const allDomRes = D.dim_indicador
      .filter((ind) => state.dominio === "Todos" || ind.dominio === state.dominio)
      .map((ind) => computeKpiAt(ind, state.mes, state.celula));
    destroyChart("chart-iso-tareas");
    charts["chart-iso-tareas"] = new Chart(document.getElementById("chart-iso-tareas"), {
      type: "bar",
      data: {
        labels: tareas.map((t) => t.tarea.replace("Involucrar a las partes interesadas", "Involucrar")),
        datasets: [
          { label: "Bueno", data: tareas.map((t) => allDomRes.filter((r) => r.ind.id_tarea === t.id_tarea && r.estado === "Bueno").length), backgroundColor: COLORS.ok },
          { label: "Intermedio", data: tareas.map((t) => allDomRes.filter((r) => r.ind.id_tarea === t.id_tarea && r.estado === "Intermedio").length), backgroundColor: COLORS.warn },
          { label: "Bajo", data: tareas.map((t) => allDomRes.filter((r) => r.ind.id_tarea === t.id_tarea && r.estado === "Bajo").length), backgroundColor: COLORS.bad },
          { label: "No eval.", data: tareas.map((t) => allDomRes.filter((r) => r.ind.id_tarea === t.id_tarea && r.estado === "No evaluado").length), backgroundColor: COLORS.slateLight },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elements) => {
          if (elements.length) {
            const tid = tareas[elements[0].index].id_tarea;
            state.isoTask = state.isoTask === tid ? null : tid;
            renderResumen();
            renderActiveChips();
          }
        },
        plugins: { legend: { position: "bottom", labels: { boxWidth: 10, font: { size: 11 } } } },
        scales: {
          x: { stacked: true, grid: { display: false } },
          y: { stacked: true, ticks: { stepSize: 1 }, grid: { color: "#eef2f6" } },
        },
      },
    });

    // KPI Table
    document.getElementById("lbl-kpi-count").textContent = `${visibleRes.length} de ${allRes.length} indicadores`;
    const tbody = document.querySelector("#tbl-resumen-kpis tbody");
    tbody.innerHTML = visibleRes.map((r) => {
      const mark = r.isOp && state.celula !== "TODAS" && r.valor !== null;
      return `
        <tr class="clickable" data-kpi="${esc(r.ind.id_indicador)}">
          <td class="code-cell">${esc(r.ind.id_indicador)}</td>
          <td>${esc(r.ind.nombre)}</td>
          <td><span class="badge badge-neutral">${esc(r.ind.dominio)}</span></td>
          <td class="num">${esc(fmtValueWithUnit(r.valor, r.ind.unidad, mark))}</td>
          <td class="num">${esc(fmtValueWithUnit(r.meta, r.ind.unidad))}</td>
          <td class="num">${r.cumplimiento !== null ? `${fmtNum(r.cumplimiento, 1)} %` : "—"}</td>
          <td><span class="badge ${statusBadgeClass(r.estado)}">${esc(r.estado)}</span></td>
        </tr>
      `;
    }).join("");
    tbody.querySelectorAll("tr").forEach((tr) => {
      tr.addEventListener("click", () => openKpiDialog(tr.dataset.kpi));
    });

    // Executive Alerts & Recent Decisions
    const alertsEl = document.getElementById("resumen-alertas");
    const alerts = [];
    const kpi05 = computeKpiAt(indById.get("KPI-05"), state.mes, state.celula);
    if (kpi05.estado === "Bajo") {
      alerts.push({
        sev: "sev-bad",
        badge: "Crítico · TI",
        title: `MTTR de vulnerabilidades críticas en ${fmtNum(kpi05.valor, 1)} h (meta: 72 h)`,
        desc: "Atraso en P2.2 y P2.3 mantiene el riesgo R03 en nivel Alto. Requiere acelerar la integración automática de pruebas de seguridad con la ALM.",
        action: () => openKpiDialog("KPI-05"),
        actionLabel: "Ver hoja de vida KPI-05",
      });
    }
    const kpi03 = computeKpiAt(indById.get("KPI-03"), state.mes, "TODAS");
    if (kpi03.valor === 0) {
      alerts.push({
        sev: "sev-bad",
        badge: "Inconsistencia PETI · IA",
        title: "KPI-03 en 0 casos de IA en producción (METI03 exige 1 al año 1)",
        desc: "Los proyectos P3.1 y P3.3 que habilitan producción inician en el mes 13 (fase 3). Requiere decisión del Comité para ajustar METI03 en PETI v1.1 o adelantar piloto.",
        action: () => switchTab("panel-ia"),
        actionLabel: "Revisar Gobierno de IA",
      });
    }
    alerts.push({
      sev: "sev-warn",
      badge: "Brecha estructural · Datos",
      title: "Madurez DAMA-DMBOK2 en 0,83 / 5 (Gobierno 0,25 · Metadatos 0,00)",
      desc: "P2.8 está programado en fase 2; adelantar la constitución del Comité y roles de datos a fase 1 desbloquea 7 objetivos COBIT de riesgo alto y la regla de dependencia DAMA.",
      action: () => switchTab("panel-datos"),
      actionLabel: "Abrir diagnóstico DAMA",
    });
    const ia01 = computeKpiAt(indById.get("IA-01"), state.mes, state.celula);
    if (ia01.valor !== null && ia01.valor < 80) {
      alerts.push({
        sev: "sev-warn",
        badge: "ISO/IEC 42001 · IA",
        title: `Evaluación de riesgo de IA en ${fmtNum(ia01.valor, 1)} % (meta: 80 %)`,
        desc: "Existen sistemas de IA registrados en inventario que aún operan sin evaluación formal de riesgo antes de pasar a producción.",
        action: () => openKpiDialog("IA-01"),
        actionLabel: "Ver detalle IA-01",
      });
    }
    const recentDecs = [...D.fact_decision, ...state.customDecisions]
      .filter((d) => d.mes <= state.mes)
      .slice(-2)
      .reverse();
    for (const dec of recentDecs) {
      alerts.push({
        sev: "sev-ok",
        badge: `Decisión ${dec.instancia} · M${dec.mes}`,
        title: `${dec.celula} · ${dec.foco} (${dec.id_indicador || "—"} / ${dec.id_proyecto || "—"})`,
        desc: dec.decision,
        action: () => switchTab("panel-decisiones"),
        actionLabel: "Ver bitácora completa",
      });
    }

    alertsEl.innerHTML = "";
    for (const a of alerts) {
      const div = document.createElement("div");
      div.className = `alert-item ${a.sev}`;
      div.innerHTML = `
        <div class="alert-head">
          <span class="alert-title">${esc(a.title)}</span>
          <span class="badge badge-neutral">${esc(a.badge)}</span>
        </div>
        <p class="alert-desc">${esc(a.desc)}</p>
        <div class="alert-foot">
          <span>Acción recomendada para el Comité</span>
          <button type="button" class="link-btn">${esc(a.actionLabel)}</button>
        </div>
      `;
      div.querySelector(".link-btn").addEventListener("click", a.action);
      alertsEl.appendChild(div);
    }
  }

  // ======================================================================
  // PANEL 2: GOBIERNO DE TI
  // ======================================================================
  function renderTi() {
    const proyMes = D.fact_proyecto_mes.filter((p) => p.mes === state.mes);
    const term = proyMes.filter((p) => p.estado === "Terminado").length;
    const atras = proyMes.filter((p) => p.estado === "Atrasado").length;
    const ejec = proyMes.filter((p) => p.estado === "En ejecución").length;

    const vulnFiltered = D.fact_vuln_agg.filter((v) => v.mes <= state.mes && (state.celula === "TODAS" || v.id_celula === state.celula));
    const totalVuln = vulnFiltered.reduce((s, v) => s + v.count, 0);
    const critVuln = vulnFiltered.filter((v) => v.severidad === "Crítica").reduce((s, v) => s + v.count, 0);
    const cobitAvg = D.cobit.reduce((s, c) => s + c.nivel_actual, 0) / D.cobit.length;
    const cobitHigh = D.cobit.filter((c) => c.nivel_riesgo === "Alto").length;

    document.getElementById("ti-cards").innerHTML = `
      <div class="kpi-card accent-navy">
        <span class="kpi-card-label">Portafolio PETI (Mes ${state.mes})</span>
        <span class="kpi-card-value">${term} / 25</span>
        <span class="kpi-card-sub">${ejec} en ejecución · ${atras} atrasado(s)</span>
      </div>
      <div class="kpi-card accent-warn">
        <span class="kpi-card-label">Capacidad COBIT 2019</span>
        <span class="kpi-card-value">${fmtNum(cobitAvg, 2)} / 5</span>
        <span class="kpi-card-sub">${cobitHigh} objetivos en riesgo alto · 24 sin responsable</span>
      </div>
      <div class="kpi-card accent-bad">
        <span class="kpi-card-label">Vulnerabilidades acumuladas</span>
        <span class="kpi-card-value">${totalVuln.toLocaleString("es-CO")}</span>
        <span class="kpi-card-sub">${critVuln} críticas ${state.celula !== "TODAS" ? `en ${state.celula}` : "en 12 células"}</span>
      </div>
      <div class="kpi-card accent-ok">
        <span class="kpi-card-label">Autoevaluación EIS (Gobierno TI)</span>
        <span class="kpi-card-value">21 / 62 pts</span>
        <span class="kpi-card-sub">33,9 % · Nivel 1 Inicial · Meta mes 12: 36 pts</span>
      </div>
    `;

    // S-Curve PETI
    const mesesLabels = [];
    const planAcum = [];
    const realAcum = [];
    for (let m = 1; m <= state.mes; m++) {
      mesesLabels.push(fechaByMes.get(m)?.etiqueta || `M${m}`);
      planAcum.push(D.dim_proyecto.filter((p) => p.mes_fin_plan <= m).length);
      realAcum.push(D.dim_proyecto.filter((p) => p.mes_fin_real !== null && p.mes_fin_real <= m).length);
    }
    destroyChart("chart-peti-curva");
    charts["chart-peti-curva"] = new Chart(document.getElementById("chart-peti-curva"), {
      type: "line",
      data: {
        labels: mesesLabels,
        datasets: [
          { label: "Terminados plan (acum.)", data: planAcum, borderColor: COLORS.neutral, borderDash: [5, 5], tension: 0.2, pointRadius: 3 },
          { label: "Terminados real (acum.)", data: realAcum, borderColor: COLORS.navy, backgroundColor: COLORS.navySoft, fill: true, tension: 0.2, pointRadius: 4 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } } },
        scales: { y: { min: 0, max: 25, grid: { color: "#eef2f6" } }, x: { grid: { display: false } } },
      },
    });

    // COBIT by Domain
    const doms = ["EDM", "APO", "BAI", "DSS", "MEA"];
    const domAct = doms.map((d) => {
      const items = D.cobit.filter((c) => c.dominio === d);
      return Math.round((items.reduce((s, x) => s + x.nivel_actual, 0) / items.length) * 100) / 100;
    });
    const domObj = doms.map((d) => {
      const items = D.cobit.filter((c) => c.dominio === d);
      return Math.round((items.reduce((s, x) => s + x.nivel_objetivo, 0) / items.length) * 100) / 100;
    });
    destroyChart("chart-cobit-dominios");
    charts["chart-cobit-dominios"] = new Chart(document.getElementById("chart-cobit-dominios"), {
      type: "bar",
      data: {
        labels: doms,
        datasets: [
          { label: "Nivel actual", data: domAct, backgroundColor: COLORS.navy, borderRadius: 4 },
          { label: "Objetivo mes 24", data: domObj, backgroundColor: "#93b4d8", borderRadius: 4 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elements) => {
          if (elements.length) {
            const d = doms[elements[0].index];
            state.cobitDomain = state.cobitDomain === d ? null : d;
            renderCobitTable();
            renderActiveChips();
          }
        },
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } } },
        scales: { y: { min: 0, max: 5, grid: { color: "#eef2f6" } }, x: { grid: { display: false } } },
      },
    });

    // MTTR by Cell (KPI-05)
    const cells = D.dim_celula.filter((c) => c.id_celula !== "OPE");
    const mttrVals = cells.map((c) => {
      const r = computeKpiAt(indById.get("KPI-05"), state.mes, c.id_celula);
      return r.valor !== null ? Math.round(r.valor * 10) / 10 : 0;
    });
    destroyChart("chart-vuln-celula");
    charts["chart-vuln-celula"] = new Chart(document.getElementById("chart-vuln-celula"), {
      type: "bar",
      data: {
        labels: cells.map((c) => c.id_celula),
        datasets: [
          {
            label: "MTTR crítico (h)",
            data: mttrVals,
            backgroundColor: mttrVals.map((v, i) => {
              const cid = cells[i].id_celula;
              if (state.celula !== "TODAS" && state.celula !== cid) return "#cbd5e1";
              return v <= 72 ? COLORS.ok : v <= 150 ? COLORS.warn : COLORS.bad;
            }),
            borderRadius: 4,
          },
          {
            type: "line",
            label: "Meta Año 1 (72 h)",
            data: cells.map(() => 72),
            borderColor: COLORS.navy,
            borderDash: [4, 4],
            pointRadius: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elements) => {
          if (elements.length) {
            const cid = cells[elements[0].index].id_celula;
            state.celula = state.celula === cid ? "TODAS" : cid;
            document.getElementById("filter-celula").value = state.celula;
            renderAll();
          }
        },
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } } },
        scales: { y: { beginAtZero: true, grid: { color: "#eef2f6" } }, x: { grid: { display: false } } },
      },
    });

    // Vulnerabilities per month stacked by severity
    const sevs = ["Crítica", "Alta", "Media", "Baja"];
    const sevColors = { "Crítica": COLORS.bad, "Alta": "#ea580c", "Media": COLORS.warn, "Baja": "#94a3b8" };
    destroyChart("chart-vuln-mes");
    charts["chart-vuln-mes"] = new Chart(document.getElementById("chart-vuln-mes"), {
      type: "bar",
      data: {
        labels: mesesLabels,
        datasets: sevs.map((sv) => ({
          label: sv,
          backgroundColor: sevColors[sv],
          data: Array.from({ length: state.mes }, (_, idx) => {
            const m = idx + 1;
            return vulnFiltered.filter((v) => v.mes === m && v.severidad === sv).reduce((s, x) => s + x.count, 0);
          }),
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom", labels: { boxWidth: 10, font: { size: 11 } } } },
        scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, grid: { color: "#eef2f6" } } },
      },
    });

    renderTiTables();
    renderCobitTable();
  }

  function renderTiTables() {
    const proyMesMap = new Map(D.fact_proyecto_mes.filter((p) => p.mes === state.mes).map((p) => [p.id_proyecto, p]));
    const rows = D.dim_proyecto.map((p) => {
      const pm = proyMesMap.get(p.id_proyecto) || { avance_plan: 0, avance_real: 0, estado: "Pendiente" };
      return { ...p, ...pm };
    }).filter((p) => state.proyectoEstado === "Todos" || p.estado === state.proyectoEstado);

    const tbody = document.querySelector("#tbl-proyectos tbody");
    tbody.innerHTML = rows.map((p) => `
      <tr class="clickable" data-proy="${esc(p.id_proyecto)}">
        <td class="code-cell">${esc(p.id_proyecto)}</td>
        <td>${esc(p.nombre)}</td>
        <td>Fase ${p.fase}</td>
        <td>${esc(p.objetivo)}</td>
        <td>${esc(p.responsable)}</td>
        <td class="num">${fmtNum(p.avance_plan, 0)} %</td>
        <td class="num">${fmtNum(p.avance_real, 0)} %</td>
        <td><span class="badge ${statusBadgeClass(p.estado)}">${esc(p.estado)}</span></td>
      </tr>
    `).join("");
    tbody.querySelectorAll("tr").forEach((tr) => {
      tr.addEventListener("click", () => openProyectoDialog(tr.dataset.proy));
    });

    // Risks table
    const rtbody = document.querySelector("#tbl-riesgos tbody");
    rtbody.innerHTML = D.dim_riesgo.map((r) => `
      <tr class="clickable" data-risk="${esc(r.id_riesgo)}">
        <td class="code-cell">${esc(r.id_riesgo)}</td>
        <td>${esc(r.riesgo)}</td>
        <td><span class="badge ${riskBadgeClass(r.nivel)}">${esc(r.nivel)}</span></td>
        <td><span class="badge ${riskBadgeClass(r.nivel_corte)}">${esc(r.nivel_corte)}</span></td>
        <td>${esc(r.proyectos)}</td>
      </tr>
    `).join("");
    rtbody.querySelectorAll("tr").forEach((tr) => {
      tr.addEventListener("click", () => {
        const risk = D.dim_riesgo.find((x) => x.id_riesgo === tr.dataset.risk);
        if (!risk) return;
        openSimpleDialog(`Riesgo de TI · ${risk.id_riesgo}`, risk.riesgo, [
          ["Probabilidad / Impacto", `${risk.probabilidad} / ${risk.impacto}`],
          ["Nivel inicial PETI", risk.nivel],
          ["Nivel al corte", risk.nivel_corte],
          ["Proyectos vinculados", risk.proyectos],
        ], `<p><strong>Tratamiento:</strong> ${esc(risk.tratamiento)}</p><p><strong>Motivo del estado al corte:</strong> ${esc(risk.motivo_cambio)}</p>`);
      });
    });
  }

  function renderCobitTable() {
    let items = D.cobit;
    if (state.cobitDomain) items = items.filter((c) => c.dominio === state.cobitDomain);
    if (state.cobitQuick === "Alto") items = items.filter((c) => c.nivel_riesgo === "Alto");
    else if (state.cobitQuick === "SinResp") items = items.filter((c) => c.responsable === "No se sabe");

    const tbody = document.querySelector("#tbl-cobit tbody");
    tbody.innerHTML = items.map((c) => `
      <tr class="clickable" data-cobit="${esc(c.codigo)}">
        <td class="code-cell">${esc(c.codigo)}</td>
        <td>${esc(c.nombre)}</td>
        <td class="num"><span class="badge ${riskBadgeClass(c.nivel_riesgo)}">${c.riesgo}</span></td>
        <td class="num">${c.nivel_actual}</td>
        <td class="num">${c.nivel_objetivo}</td>
        <td>${esc(c.responsable)}</td>
      </tr>
    `).join("");
    tbody.querySelectorAll("tr").forEach((tr) => {
      tr.addEventListener("click", () => {
        const c = D.cobit.find((x) => x.codigo === tr.dataset.cobit);
        if (!c) return;
        openSimpleDialog(`COBIT 2019 · Dominio ${c.dominio}`, `${c.codigo} — ${c.nombre}`, [
          ["Importancia / Desempeño", `${c.importancia} / ${c.desempeno} (Riesgo: ${c.riesgo})`],
          ["Capacidad Actual → Mes 24", `${c.nivel_actual} → ${c.nivel_objetivo} (escala 0–5)`],
          ["Formalizado / Auditado", `${c.formalidad} / ${c.auditado}`],
          ["Responsable actual", c.responsable],
        ], `<p><strong>Quién lo ejecuta:</strong> ${esc(c.quien_hace)}</p><p><strong>Observaciones y brechas:</strong> ${esc(c.observaciones)}</p>`);
      });
    });
  }

  // ======================================================================
  // PANEL 3: GOBIERNO DE DATOS (DAMA-DMBOK2 + LEY 1581)
  // ======================================================================
  function renderDatos() {
    const dat01 = computeKpiAt(indById.get("DAT-01"), state.mes, "TODAS");
    const dat02 = computeKpiAt(indById.get("DAT-02"), state.mes, "TODAS");
    const dat03 = computeKpiAt(indById.get("DAT-03"), state.mes, "TODAS");
    const critAreas = D.dmma.areas.filter((a) => a.semaforo === "Crítico").length;

    document.getElementById("datos-cards").innerHTML = `
      <div class="kpi-card accent-bad">
        <span class="kpi-card-label">Madurez DAMA-DMBOK2</span>
        <span class="kpi-card-value">${fmtNum(D.dmma.global_actual, 2)} → ${fmtNum(D.dmma.global_objetivo, 2)}</span>
        <span class="kpi-card-sub">Nivel 1 Inicial · Brecha ${fmtNum(D.dmma.brecha_global, 2)} (${critAreas} áreas en Crítico)</span>
      </div>
      <button type="button" class="kpi-card accent-warn" data-dkpi="DAT-01">
        <span class="kpi-card-label">Solicitudes titulares en plazo (DAT-01)</span>
        <span class="kpi-card-value">${fmtValueWithUnit(dat01.valor, "%")}</span>
        <span class="kpi-card-sub">Ley 1581 · Meta Año 1: 95 % · Clic para detalle</span>
      </button>
      <button type="button" class="kpi-card accent-bad" data-dkpi="DAT-02">
        <span class="kpi-card-label">Activos de datos clasificados (DAT-02)</span>
        <span class="kpi-card-value">${fmtValueWithUnit(dat02.valor, "%")}</span>
        <span class="kpi-card-sub">Meta Año 1: 60 % · P3.5 · Clic para detalle</span>
      </button>
      <button type="button" class="kpi-card accent-ok" data-dkpi="DAT-03">
        <span class="kpi-card-label">Transferencias internacionales (DAT-03)</span>
        <span class="kpi-card-value">${fmtValueWithUnit(dat03.valor, "%")}</span>
        <span class="kpi-card-sub">Meta Año 1: 80 % · P1.9 · Clic para detalle</span>
      </button>
    `;
    document.querySelectorAll("#datos-cards [data-dkpi]").forEach((b) => {
      b.addEventListener("click", () => openKpiDialog(b.dataset.dkpi));
    });

    // Radar Chart DAMA
    const areas = D.dmma.areas;
    destroyChart("chart-dama-radar");
    charts["chart-dama-radar"] = new Chart(document.getElementById("chart-dama-radar"), {
      type: "radar",
      data: {
        labels: areas.map((a) => a.area),
        datasets: [
          {
            label: "Madurez actual",
            data: areas.map((a) => a.actual),
            borderColor: COLORS.bad,
            backgroundColor: "rgba(185, 28, 28, 0.16)",
            pointBackgroundColor: COLORS.bad,
            borderWidth: 2,
          },
          {
            label: "Objetivo 24 meses",
            data: areas.map((a) => a.objetivo),
            borderColor: COLORS.navy,
            backgroundColor: "rgba(27, 58, 92, 0.10)",
            pointBackgroundColor: COLORS.navy,
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elements) => {
          if (elements.length) {
            const area = areas[elements[0].index].area;
            state.damaArea = state.damaArea === area ? "Todas" : area;
            document.getElementById("filter-dama-area").value = state.damaArea;
            renderDatosTables();
            renderActiveChips();
          }
        },
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } } },
        scales: { r: { min: 0, max: 5, ticks: { stepSize: 1, font: { size: 10 } }, pointLabels: { font: { size: 10.5 } } } },
      },
    });

    // Brechas Horizontal Bar Chart
    const sortedAreas = [...areas].sort((a, b) => b.brecha - a.brecha);
    destroyChart("chart-dama-brechas");
    charts["chart-dama-brechas"] = new Chart(document.getElementById("chart-dama-brechas"), {
      type: "bar",
      data: {
        labels: sortedAreas.map((a) => a.area),
        datasets: [{
          label: "Brecha (Objetivo − Actual)",
          data: sortedAreas.map((a) => a.brecha),
          backgroundColor: sortedAreas.map((a) => a.semaforo === "Crítico" ? COLORS.bad : COLORS.warn),
          borderRadius: 4,
        }],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elements) => {
          if (elements.length) {
            const area = sortedAreas[elements[0].index].area;
            state.damaArea = state.damaArea === area ? "Todas" : area;
            document.getElementById("filter-dama-area").value = state.damaArea;
            renderDatosTables();
            renderActiveChips();
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const a = sortedAreas[ctx.dataIndex];
                return `Brecha: ${fmtNum(a.brecha, 2)} (Actual ${fmtNum(a.actual, 2)} → Obj ${fmtNum(a.objetivo, 2)} · ${a.semaforo})`;
              },
            },
          },
        },
        scales: { x: { min: 0, max: 3, grid: { color: "#eef2f6" } }, y: { ticks: { font: { size: 11 } }, grid: { display: false } } },
      },
    });

    // Ley 1581 Titulares chart
    const mesesLabels = Array.from({ length: state.mes }, (_, i) => fechaByMes.get(i + 1)?.etiqueta || `M${i + 1}`);
    const enPlazo = Array.from({ length: state.mes }, (_, i) => D.fact_solicitud_titular.filter((s) => s.mes === i + 1 && s.en_plazo === "Sí").length);
    const fueraPlazo = Array.from({ length: state.mes }, (_, i) => D.fact_solicitud_titular.filter((s) => s.mes === i + 1 && s.en_plazo !== "Sí").length);
    destroyChart("chart-titulares");
    charts["chart-titulares"] = new Chart(document.getElementById("chart-titulares"), {
      type: "bar",
      data: {
        labels: mesesLabels,
        datasets: [
          { label: "En plazo", data: enPlazo, backgroundColor: COLORS.ok, borderRadius: 3 },
          { label: "Fuera de plazo", data: fueraPlazo, backgroundColor: COLORS.bad, borderRadius: 3 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } } },
        scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, ticks: { stepSize: 2 }, grid: { color: "#eef2f6" } } },
      },
    });

    renderDatosTables();
  }

  function renderDatosTables() {
    // Hoja de ruta
    const ruta = D.dmma.iniciativas.filter((ini) => {
      if (state.damaArea !== "Todas" && ini.area !== state.damaArea) return false;
      if (state.damaOla !== "Todas" && !ini.horizonte.startsWith(state.damaOla)) return false;
      return true;
    });
    const rtbody = document.querySelector("#tbl-dama-ruta tbody");
    rtbody.innerHTML = ruta.map((ini) => {
      const olaClass = ini.horizonte.startsWith("Q1") ? "badge-bad" : ini.horizonte.startsWith("Q2") ? "badge-warn" : "badge-navy";
      return `
        <tr class="clickable" data-inic="${esc(ini.id_criterio)}">
          <td class="code-cell">${esc(ini.id_criterio)}</td>
          <td>${esc(ini.area)}</td>
          <td>${esc(ini.iniciativa)}</td>
          <td class="num"><strong>${fmtNum(ini.prioridad, 2)}</strong></td>
          <td><span class="badge ${olaClass}">${esc(ini.horizonte.split(" (")[0])}</span></td>
          <td>${esc(ini.sponsor)}</td>
        </tr>
      `;
    }).join("");
    rtbody.querySelectorAll("tr").forEach((tr) => {
      tr.addEventListener("click", () => {
        const ini = D.dmma.iniciativas.find((x) => x.id_criterio === tr.dataset.inic);
        if (!ini) return;
        openSimpleDialog(`Iniciativa DMMA · ${ini.id_criterio}`, ini.area, [
          ["Índice de prioridad", `${fmtNum(ini.prioridad, 2)} (Imp ${ini.impacto} × Brecha ${ini.brecha} / Esf ${ini.esfuerzo})`],
          ["Horizonte recomendado", ini.horizonte],
          ["Sponsor / Data Owner", ini.sponsor],
          ["Entregable clave", ini.entregable],
        ], `<p><strong>Acción de mejora:</strong> ${esc(ini.iniciativa)}</p>`);
      });
    });

    // 44 Reactivos
    const q = state.damaSearch;
    const reactivos = D.dmma.reactivos.filter((r) => {
      if (state.damaArea !== "Todas" && r.area !== state.damaArea) return false;
      if (q && !`${r.id} ${r.area} ${r.dimension} ${r.pregunta} ${r.evidencia}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const qtbody = document.querySelector("#tbl-dama-reactivos tbody");
    qtbody.innerHTML = reactivos.map((r) => `
      <tr class="clickable" data-react="${esc(r.id)}">
        <td class="code-cell">${esc(r.id)}</td>
        <td>${esc(r.area)}</td>
        <td>${esc(r.dimension)}</td>
        <td class="num">${r.actual}</td>
        <td class="num">${r.objetivo}</td>
        <td class="num"><span class="badge ${r.brecha >= 2 ? "badge-bad" : r.brecha === 1 ? "badge-warn" : "badge-ok"}">${r.brecha}</span></td>
        <td>${esc(r.evidencia)}</td>
      </tr>
    `).join("");
    qtbody.querySelectorAll("tr").forEach((tr) => {
      tr.addEventListener("click", () => {
        const r = D.dmma.reactivos.find((x) => x.id === tr.dataset.react);
        if (!r) return;
        openSimpleDialog(`Reactivo DMMA · ${r.id}`, `${r.area} (${r.dimension})`, [
          ["Eje DAMA", r.eje],
          ["Nivel Actual → Objetivo", `${r.actual} → ${r.objetivo} (Brecha ${r.brecha})`],
        ], `<p><strong>Pregunta diagnóstica:</strong> ${esc(r.pregunta)}</p><p><strong>Regla de auditoría:</strong> ${esc(r.criterio_auditor)}</p><p><strong>Evidencia verificada:</strong> ${esc(r.evidencia)}</p>`);
      });
    });
  }

  // ======================================================================
  // PANEL 4: GOBIERNO DE IA (ISO/IEC 42001)
  // ======================================================================
  function getActiveIaSystems() {
    return D.fact_sistema_ia.filter((s) => s.mes_identificado <= state.mes && (state.celula === "TODAS" || s.id_celula === state.celula));
  }

  function renderIa() {
    const sys = getActiveIaSystems();
    const ident = sys.length;
    const reg = sys.filter((s) => s.mes_registrado !== null && s.mes_registrado <= state.mes).length;
    const sup = sys.filter((s) => s.mes_registrado !== null && s.mes_registrado <= state.mes && s.supervision_humana === "Sí").length;
    const evalR = sys.filter((s) => s.mes_evaluacion_riesgo !== null && s.mes_evaluacion_riesgo <= state.mes).length;

    const kpi04 = computeKpiAt(indById.get("KPI-04"), state.mes, state.celula);
    const kpi08 = computeKpiAt(indById.get("KPI-08"), state.mes, state.celula);
    const ia01 = computeKpiAt(indById.get("IA-01"), state.mes, state.celula);
    const ia02 = computeKpiAt(indById.get("IA-02"), state.mes, state.celula);

    document.getElementById("ia-cards").innerHTML = `
      <button type="button" class="kpi-card accent-ok" data-iakpi="KPI-08">
        <span class="kpi-card-label">Inventario IA (KPI-08)</span>
        <span class="kpi-card-value">${fmtValueWithUnit(kpi08.valor, "%")}</span>
        <span class="kpi-card-sub">${reg} de ${ident} sistemas registrados · Meta: 90 %</span>
      </button>
      <button type="button" class="kpi-card accent-warn" data-iakpi="IA-01">
        <span class="kpi-card-label">Con evaluación de riesgo (IA-01)</span>
        <span class="kpi-card-value">${fmtValueWithUnit(ia01.valor, "%")}</span>
        <span class="kpi-card-sub">${evalR} evaluados · ${Math.max(0, reg - evalR)} pendientes · Meta: 80 %</span>
      </button>
      <button type="button" class="kpi-card accent-ok" data-iakpi="IA-02">
        <span class="kpi-card-label">Supervisión humana (IA-02)</span>
        <span class="kpi-card-value">${fmtValueWithUnit(ia02.valor, "%")}</span>
        <span class="kpi-card-sub">${sup} de ${reg} con control humano · Meta: 90 %</span>
      </button>
      <button type="button" class="kpi-card accent-warn" data-iakpi="KPI-04">
        <span class="kpi-card-label">Adopción de IA en células (KPI-04)</span>
        <span class="kpi-card-value">${fmtValueWithUnit(kpi04.valor, "%")}</span>
        <span class="kpi-card-sub">Meta Año 1: 85 % · Meta Año 2: 95 %</span>
      </button>
    `;
    document.querySelectorAll("#ia-cards [data-iakpi]").forEach((b) => {
      b.addEventListener("click", () => openKpiDialog(b.dataset.iakpi));
    });

    // Funnel Chart
    destroyChart("chart-ia-embudo");
    charts["chart-ia-embudo"] = new Chart(document.getElementById("chart-ia-embudo"), {
      type: "bar",
      data: {
        labels: ["1. Identificados", "2. Registrados (KPI-08)", "3. Supervisión humana (IA-02)", "4. Evaluación de riesgo (IA-01)"],
        datasets: [{
          label: "Sistemas de IA",
          data: [ident, reg, sup, evalR],
          backgroundColor: [COLORS.navy, "#2563eb", COLORS.ok, COLORS.warn],
          borderRadius: 4,
        }],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { x: { beginAtZero: true, grid: { color: "#eef2f6" } }, y: { grid: { display: false } } },
      },
    });

    // Risk x Personal Data
    const risks = ["Alto", "Medio", "Bajo"];
    destroyChart("chart-ia-riesgo");
    charts["chart-ia-riesgo"] = new Chart(document.getElementById("chart-ia-riesgo"), {
      type: "bar",
      data: {
        labels: risks,
        datasets: [
          { label: "Usa datos personales (Sí)", data: risks.map((rk) => sys.filter((s) => s.nivel_riesgo === rk && s.usa_datos_personales === "Sí").length), backgroundColor: COLORS.bad, borderRadius: 4 },
          { label: "Sin datos personales (No)", data: risks.map((rk) => sys.filter((s) => s.nivel_riesgo === rk && s.usa_datos_personales !== "Sí").length), backgroundColor: "#64748b", borderRadius: 4 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elements) => {
          if (elements.length) {
            const rk = risks[elements[0].index];
            state.iaFilter = rk === "Alto" ? "Alto" : "Todos";
            syncPressed("#filter-ia-riesgo button", "iarisk", state.iaFilter);
            renderIaTable();
          }
        },
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } } },
        scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, ticks: { stepSize: 2 }, grid: { color: "#eef2f6" } } },
      },
    });

    // Type doughnut
    const tipos = [...new Set(sys.map((s) => s.tipo))];
    destroyChart("chart-ia-tipo");
    charts["chart-ia-tipo"] = new Chart(document.getElementById("chart-ia-tipo"), {
      type: "doughnut",
      data: {
        labels: tipos,
        datasets: [{
          data: tipos.map((t) => sys.filter((s) => s.tipo === t).length),
          backgroundColor: [COLORS.navy, "#2563eb", "#0f766e", "#d97706", "#64748b", "#7c3aed"],
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "right", labels: { boxWidth: 11, font: { size: 11 } } } },
      },
    });

    // IA Hallazgos panel
    const altoConDatos = sys.filter((s) => s.nivel_riesgo === "Alto" && s.usa_datos_personales === "Sí").length;
    const sinEval = sys.filter((s) => s.mes_registrado !== null && s.mes_registrado <= state.mes && (s.mes_evaluacion_riesgo === null || s.mes_evaluacion_riesgo > state.mes)).length;
    document.getElementById("ia-hallazgos").innerHTML = `
      <div class="alert-item sev-bad">
        <div class="alert-head"><span class="alert-title">Inconsistencia en KPI-03 (METI03 vs. fase 3)</span><span class="badge badge-bad">PETI v1.1</span></div>
        <p class="alert-desc">METI03 fija 1 caso de IA en producción al mes 12, pero los proyectos P3.1 (RAG) y P3.3 (agente conversacional) inician en el mes 13. El Comité debe ajustar la meta o aprobar un piloto temprano.</p>
      </div>
      <div class="alert-item sev-warn">
        <div class="alert-head"><span class="alert-title">${sinEval} sistema(s) registrado(s) sin evaluación de riesgo</span><span class="badge badge-warn">ISO 42001</span></div>
        <p class="alert-desc">Bloquea el pase a producción bajo el Manual de IA Responsable (P1.2) y mantiene IA-01 por debajo de la meta del 80 %.</p>
      </div>
      <div class="alert-item sev-warn">
        <div class="alert-head"><span class="alert-title">${altoConDatos} sistema(s) de riesgo Alto con datos personales</span><span class="badge badge-warn">Ley 1581 + P1.4</span></div>
        <p class="alert-desc">Exigen permisos como código (P1.4), registro de transferencias (P1.9) y validación periódica de supervisión humana (IA-02).</p>
      </div>
    `;

    renderIaTable();
  }

  function renderIaTable() {
    let sys = getActiveIaSystems();
    if (state.iaFilter === "Alto") sys = sys.filter((s) => s.nivel_riesgo === "Alto");
    else if (state.iaFilter === "SinEval") sys = sys.filter((s) => s.mes_evaluacion_riesgo === null || s.mes_evaluacion_riesgo > state.mes);
    else if (state.iaFilter === "DatosPers") sys = sys.filter((s) => s.usa_datos_personales === "Sí");

    const tbody = document.querySelector("#tbl-sistemas-ia tbody");
    tbody.innerHTML = sys.map((s) => {
      const regOk = s.mes_registrado !== null && s.mes_registrado <= state.mes;
      const evalOk = s.mes_evaluacion_riesgo !== null && s.mes_evaluacion_riesgo <= state.mes;
      const est = !regOk ? "Sin registrar" : !evalOk ? "Sin eval. riesgo" : "Gobernado";
      const estCls = est === "Gobernado" ? "badge-ok" : est === "Sin eval. riesgo" ? "badge-warn" : "badge-bad";
      return `
        <tr class="clickable" data-iasys="${esc(s.id_sistema)}">
          <td class="code-cell">${esc(s.id_sistema)}</td>
          <td>${esc(s.id_celula)}</td>
          <td>${esc(s.tipo)}</td>
          <td>${esc(s.origen)}</td>
          <td><span class="badge ${riskBadgeClass(s.nivel_riesgo)}">${esc(s.nivel_riesgo)}</span></td>
          <td>${esc(s.usa_datos_personales)}</td>
          <td>${esc(s.supervision_humana)}</td>
          <td><span class="badge ${estCls}">${esc(est)}</span></td>
        </tr>
      `;
    }).join("");
    tbody.querySelectorAll("tr").forEach((tr) => {
      tr.addEventListener("click", () => {
        const s = D.fact_sistema_ia.find((x) => x.id_sistema === tr.dataset.iasys);
        if (!s) return;
        const regOk = s.mes_registrado !== null && s.mes_registrado <= state.mes;
        const evalOk = s.mes_evaluacion_riesgo !== null && s.mes_evaluacion_riesgo <= state.mes;
        openSimpleDialog(`Sistema de IA · ${s.id_sistema}`, `${s.tipo} (${s.id_celula})`, [
          ["Origen", s.origen],
          ["Nivel de riesgo", s.nivel_riesgo],
          ["Usa datos personales", s.usa_datos_personales],
          ["Supervisión humana", s.supervision_humana],
          ["Mes identificado / registrado", `M${s.mes_identificado} / ${s.mes_registrado ? `M${s.mes_registrado}` : "Pendiente"}`],
          ["Evaluación de riesgo", s.mes_evaluacion_riesgo ? `M${s.mes_evaluacion_riesgo}` : "Pendiente"],
        ], `<p><strong>Estado de controles ISO/IEC 42001 al mes ${state.mes}:</strong> Inventario ${regOk ? "cumplido" : "pendiente"} · Evaluación de riesgo ${evalOk ? "cumplida" : "pendiente"} · Supervisión humana: ${esc(s.supervision_humana)}.</p>`);
      });
    });
  }

  // ======================================================================
  // PANEL 5: SIMULADOR Y BITÁCORA DE DECISIONES
  // ======================================================================
  function renderDecisiones() {
    renderSimulador();
    renderDecisionesTable();
  }

  function renderSimulador() {
    const isoOk = document.getElementById("sim-iso27001").checked;
    const p28 = document.getElementById("sim-adelantar-p28").checked;
    const choque = document.getElementById("sim-choque-mttr").checked;
    const ola = Number(document.getElementById("sim-dama-ola").value);

    // Exact baseline & sensitivity numbers grounded in repo deliverables
    const base = { dama: 0.83, cobit: 1.23, eis: 21, kpiBueno: 6, riesgosAltos: 2 };
    let dama = base.dama;
    let cobit = base.cobit;
    let eis = base.eis;
    let kpiBueno = base.kpiBueno;
    let riesgosAltos = base.riesgosAltos;

    // Sensitivity ISO 27001 (exact figures from autoevaluacion-gobierno-ti.md, diagnosticos-cobit.md, DMMA)
    if (!isoOk) {
      dama -= 0.02;
      cobit -= 0.10;
      eis -= 2;
      kpiBueno -= 1; // KPI-07 drops
      riesgosAltos += 1; // R02 returns to Alto
    }

    // Adelantar P2.8 a Fase 1 (+9 pts EIS, unlocks 7 high-risk COBIT objectives, lifts Gobierno de Datos)
    if (p28) {
      eis += 9;
      cobit += 0.45;
      dama += 0.34;
    }

    // Plan de choque MTTR (P2.2 + P2.3) y rotación (P2.1)
    if (choque) {
      kpiBueno += 2; // KPI-05 and KPI-10 move to Bueno
      riesgosAltos = Math.max(0, riesgosAltos - 2); // R03 & R06 drop from Alto
      cobit += 0.18;
      eis += 2;
    }

    // DAMA Waves progression (0 -> 0.83, 1 -> +0.62, 2 -> +1.28, 3 -> +1.80 => 2.63)
    const olaLabels = [
      "Línea base actual (0,83)",
      "Ola 1: + 6 Quick Wins (0–3 meses)",
      "Ola 2: + 7 Estructurales (4–9 meses)",
      "Ola 3: + 5 Transformación (Meta 24 m)",
    ];
    document.getElementById("sim-ola-label").textContent = olaLabels[ola];
    if (ola === 1) { dama += 0.62; cobit += 0.25; eis += 3; kpiBueno += 1; }
    else if (ola === 2) { dama += 1.28; cobit += 0.72; eis += 8; kpiBueno += 3; }
    else if (ola === 3) { dama = isoOk ? 2.63 : 2.55; cobit = Math.min(2.48, cobit + 1.05); eis = Math.min(38, eis + 12); kpiBueno = Math.min(16, kpiBueno + 5); }

    dama = Math.min(2.63, Math.max(0, Math.round(dama * 100) / 100));
    cobit = Math.min(2.48, Math.max(0, Math.round(cobit * 100) / 100));
    eis = Math.min(38, Math.max(0, Math.round(eis)));
    kpiBueno = Math.min(18, Math.max(0, kpiBueno));

    const deltaHtml = (val, b, dec = 2, invert = false) => {
      const d = Math.round((val - b) * 100) / 100;
      if (d === 0) return `<span class="sim-delta zero">Sin cambio</span>`;
      const good = invert ? d < 0 : d > 0;
      return `<span class="sim-delta ${good ? "pos" : "neg"}">${d > 0 ? "+" : ""}${fmtNum(d, dec)} vs. base</span>`;
    };

    document.getElementById("sim-metrics").innerHTML = `
      <div class="sim-metric-box">
        <span>DAMA-DMBOK2</span>
        <strong>${fmtNum(dama, 2)} / 5</strong>
        ${deltaHtml(dama, base.dama, 2)}
      </div>
      <div class="sim-metric-box">
        <span>COBIT 2019</span>
        <strong>${fmtNum(cobit, 2)} / 5</strong>
        ${deltaHtml(cobit, base.cobit, 2)}
      </div>
      <div class="sim-metric-box">
        <span>EIS Gobierno TI</span>
        <strong>${eis} / 62 pts</strong>
        ${deltaHtml(eis, base.eis, 0)}
      </div>
      <div class="sim-metric-box">
        <span>KPIs en Bueno</span>
        <strong>${kpiBueno} / 18</strong>
        ${deltaHtml(kpiBueno, base.kpiBueno, 0)}
      </div>
      <div class="sim-metric-box">
        <span>Riesgos Altos</span>
        <strong>${riesgosAltos}</strong>
        ${deltaHtml(riesgosAltos, base.riesgosAltos, 0, true)}
      </div>
    `;

    destroyChart("chart-simulador");
    charts["chart-simulador"] = new Chart(document.getElementById("chart-simulador"), {
      type: "bar",
      data: {
        labels: ["DAMA-DMBOK2 (%)", "COBIT 2019 (%)", "EIS Gobierno TI (%)", "KPIs en Bueno (%)"],
        datasets: [
          {
            label: "Estado actual (base)",
            data: [(base.dama / 5) * 100, (base.cobit / 5) * 100, (base.eis / 62) * 100, (base.kpiBueno / 18) * 100].map((x) => Math.round(x * 10) / 10),
            backgroundColor: "#94a3b8",
            borderRadius: 4,
          },
          {
            label: "Escenario simulado",
            data: [(dama / 5) * 100, (cobit / 5) * 100, (eis / 62) * 100, (kpiBueno / 18) * 100].map((x) => Math.round(x * 10) / 10),
            backgroundColor: isoOk ? COLORS.navy : COLORS.bad,
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } } },
        scales: { y: { min: 0, max: 100, ticks: { callback: (v) => `${v}%` }, grid: { color: "#eef2f6" } }, x: { grid: { display: false } } },
      },
    });
  }

  function renderDecisionesTable() {
    const all = [...D.fact_decision, ...state.customDecisions]
      .filter((d) => d.mes <= state.mes || d.custom)
      .filter((d) => state.celula === "TODAS" || d.celula === "OPE" || d.celula === state.celula)
      .reverse();

    document.getElementById("btn-clear-custom-dec").hidden = state.customDecisions.length === 0;
    const tbody = document.querySelector("#tbl-decisiones tbody");
    tbody.innerHTML = all.map((d) => `
      <tr>
        <td class="code-cell">${esc(d.fecha)}</td>
        <td><span class="badge ${d.instancia === "Comité Directivo" ? "badge-navy" : "badge-neutral"}">${esc(d.instancia)}</span></td>
        <td>${esc(d.foco)}</td>
        <td>${esc(d.celula)}</td>
        <td><strong>${esc(d.decision)}</strong><br><span class="badge-muted">${esc(d.justificacion)}</span></td>
        <td>${esc(d.responsable)}</td>
        <td class="code-cell">${esc(d.id_indicador || "—")} / ${esc(d.id_proyecto || "—")}</td>
      </tr>
    `).join("");
  }

  function handleAddDecision(e) {
    e.preventDefault();
    const entry = {
      fecha: new Date().toISOString().slice(0, 10),
      ciclo: `M${state.mes}`,
      celula: state.celula === "TODAS" ? "OPE" : state.celula,
      foco: document.getElementById("dec-foco").value,
      justificacion: document.getElementById("dec-justificacion").value.trim(),
      decision: document.getElementById("dec-texto").value.trim(),
      responsable: document.getElementById("dec-responsable").value.trim(),
      instancia: document.getElementById("dec-instancia").value,
      mes: state.mes,
      id_indicador: document.getElementById("dec-indicador").value,
      id_proyecto: document.getElementById("dec-proyecto").value,
      custom: true,
    };
    state.customDecisions.push(entry);
    saveCustomDecisions();
    e.target.reset();
    renderDecisionesTable();
  }

  function exportDecisionsCsv() {
    const all = [...D.fact_decision, ...state.customDecisions];
    const headers = ["fecha", "instancia", "foco", "celula", "responsable", "id_indicador", "id_proyecto", "justificacion", "decision"];
    const lines = [headers.join(",")];
    for (const d of all) {
      const row = headers.map((h) => `"${String(d[h] ?? "").replace(/"/g, '""')}"`);
      lines.push(row.join(","));
    }
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Bitacora_Decisiones_CIO_Perficient_Mes${state.mes}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ======================================================================
  // NATIVE <DIALOG> DRILL-DOWN MODALS
  // ======================================================================
  function openSimpleDialog(kicker, title, kvPairs, extraHtml) {
    destroyDialogCharts();
    document.getElementById("dialog-kicker").textContent = kicker;
    document.getElementById("dialog-title").textContent = title;
    const kvHtml = kvPairs.map(([k, v]) => `<div class="kv-item"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join("");
    document.getElementById("dialog-body").innerHTML = `<div class="kv-grid">${kvHtml}</div>${extraHtml || ""}`;
    document.getElementById("detail-dialog").showModal();
  }

  function openKpiDialog(idIndicador) {
    const ind = indById.get(idIndicador);
    if (!ind) return;
    destroyDialogCharts();
    const res = computeKpiAt(ind, state.mes, state.celula);
    const princ = principioBySec.get(ind.seccion_principio);
    const tarea = tareaById.get(ind.id_tarea);

    document.getElementById("dialog-kicker").textContent = `Hoja de vida · ${ind.id_indicador} · Dominio ${ind.dominio}`;
    document.getElementById("dialog-title").textContent = ind.nombre;

    const body = document.getElementById("dialog-body");
    body.innerHTML = `
      <div class="kv-grid">
        <div class="kv-item"><span>Valor al corte (M${state.mes})</span><strong>${esc(fmtValueWithUnit(res.valor, ind.unidad))}</strong></div>
        <div class="kv-item"><span>Meta Año 1 / Año 2</span><strong>${esc(fmtValueWithUnit(ind.meta_mes12, ind.unidad))} / ${esc(fmtValueWithUnit(ind.meta_mes24, ind.unidad))}</strong></div>
        <div class="kv-item"><span>Cumplimiento / Estado</span><strong>${res.cumplimiento !== null ? `${fmtNum(res.cumplimiento, 1)} %` : "—"} · ${esc(res.estado)}</strong></div>
        <div class="kv-item"><span>Responsable · Frecuencia</span><strong>${esc(ind.responsable)} · ${esc(ind.frecuencia)}</strong></div>
        <div class="kv-item"><span>Principio ISO/IEC 38500</span><strong>${esc(ind.seccion_principio)} ${esc(princ ? princ.nombre_es : "")}</strong></div>
        <div class="kv-item"><span>Tarea · Proyecto correctivo</span><strong>${esc(tarea ? tarea.tarea : "")} · ${esc(ind.proyecto_corrige)}</strong></div>
      </div>
      <p style="margin:0;font-size:0.84rem;color:var(--ink-muted)"><strong>Fórmula:</strong> ${esc(ind.formula)} · <strong>Línea base:</strong> ${esc(ind.linea_base)} · <strong>Origen:</strong> ${esc(ind.origen)}</p>
      <div>
        <h2 style="margin:0 0 0.4rem;font-size:0.9rem;color:var(--navy)">Evolución mensual (Mes 1 a Mes ${state.mes})</h2>
        <div class="dialog-chart-box"><canvas id="dlg-chart-trend"></canvas></div>
      </div>
      ${ind.nivel === "Célula" ? `
        <div>
          <h2 style="margin:0 0 0.4rem;font-size:0.9rem;color:var(--navy)">Desglose por célula al corte (clic en barra para filtrar)</h2>
          <div class="dialog-chart-box"><canvas id="dlg-chart-cells"></canvas></div>
        </div>
      ` : ""}
    `;

    const dlg = document.getElementById("detail-dialog");
    dlg.showModal();

    const series = computeKpiSeries(ind, state.mes, state.celula);
    dialogCharts.push(new Chart(document.getElementById("dlg-chart-trend"), {
      type: "line",
      data: {
        labels: series.labels,
        datasets: [
          { label: "Valor reportado", data: series.values, borderColor: COLORS.navy, backgroundColor: COLORS.navySoft, fill: true, spanGaps: true, tension: 0.2 },
          { label: "Meta", data: series.metas, borderColor: COLORS.bad, borderDash: [5, 4], pointRadius: 0 },
        ],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } } },
    }));

    if (ind.nivel === "Célula") {
      const cells = D.dim_celula.filter((c) => c.id_celula !== "OPE");
      const vals = cells.map((c) => {
        const cr = computeKpiAt(ind, state.mes, c.id_celula);
        return cr.valor !== null ? Math.round(cr.valor * 10) / 10 : 0;
      });
      dialogCharts.push(new Chart(document.getElementById("dlg-chart-cells"), {
        type: "bar",
        data: {
          labels: cells.map((c) => c.id_celula),
          datasets: [{
            label: ind.nombre,
            data: vals,
            backgroundColor: cells.map((c) => colorForKpiState(computeKpiAt(ind, state.mes, c.id_celula).estado)),
            borderRadius: 4,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          onClick: (_, els) => {
            if (els.length) {
              state.celula = cells[els[0].index].id_celula;
              document.getElementById("filter-celula").value = state.celula;
              dlg.close();
              renderAll();
            }
          },
          plugins: { legend: { display: false } },
        },
      }));
    }
  }

  function openProyectoDialog(idProy) {
    const p = proyById.get(idProy);
    if (!p) return;
    destroyDialogCharts();
    const hist = D.fact_proyecto_mes.filter((x) => x.id_proyecto === idProy && x.mes <= state.mes);
    const decs = [...D.fact_decision, ...state.customDecisions].filter((d) => d.id_proyecto === idProy);

    document.getElementById("dialog-kicker").textContent = `Proyecto PETI · ${p.id_proyecto} · Fase ${p.fase}`;
    document.getElementById("dialog-title").textContent = p.nombre;
    document.getElementById("dialog-body").innerHTML = `
      <div class="kv-grid">
        <div class="kv-item"><span>Objetivo / Brecha</span><strong>${esc(p.objetivo)} · ${esc(p.brecha)}</strong></div>
        <div class="kv-item"><span>Indicador asociado</span><strong>${esc(p.id_indicador)}</strong></div>
        <div class="kv-item"><span>Responsable</span><strong>${esc(p.responsable)}</strong></div>
        <div class="kv-item"><span>Ventana planeada / fin real</span><strong>M${p.mes_inicio}–M${p.mes_fin_plan} / ${p.mes_fin_real ? `M${p.mes_fin_real}` : "Pendiente"}</strong></div>
      </div>
      <div class="dialog-chart-box"><canvas id="dlg-chart-proy"></canvas></div>
      ${decs.length ? `<p style="margin:0;font-size:0.82rem"><strong>Decisiones vinculadas (${decs.length}):</strong> ${decs.map((d) => `[${esc(d.fecha)}] ${esc(d.decision)}`).join(" | ")}</p>` : ""}
    `;
    document.getElementById("detail-dialog").showModal();

    dialogCharts.push(new Chart(document.getElementById("dlg-chart-proy"), {
      type: "line",
      data: {
        labels: hist.map((h) => fechaByMes.get(h.mes)?.etiqueta || `M${h.mes}`),
        datasets: [
          { label: "Avance planeado (%)", data: hist.map((h) => h.avance_plan), borderColor: COLORS.neutral, borderDash: [5, 4] },
          { label: "Avance real (%)", data: hist.map((h) => h.avance_real), borderColor: COLORS.navy, backgroundColor: COLORS.navySoft, fill: true },
        ],
      },
      options: { responsive: true, maintainAspectRatio: false, scales: { y: { min: 0, max: 100 } }, plugins: { legend: { position: "bottom" } } },
    }));
  }

  function openFrameworkDialog(m) {
    openSimpleDialog(`Diagnóstico multimarco · ${m.fecha}`, m.marco, [
      ["Resultado actual", m.etiqueta_actual],
      ["Meta / proyección", m.etiqueta_objetivo],
      ["Escala original", m.escala],
      ["Ubicación en repositorio", m.fuente],
    ], `<p><strong>Hallazgo principal / punto más débil:</strong> ${esc(m.mas_debil)}</p>`);
  }

  function openMethodologyModal() {
    openSimpleDialog("Gobierno y Servicios de TI · USC", "Fuentes verificadas, alcance y límites del tablero", [
      ["Organización evaluada", D.meta.organizacion],
      ["Equipo evaluador", D.meta.equipo],
      ["Horizonte PETI", D.meta.horizonte],
      ["Fecha de generación", D.meta.fecha_generacion],
    ], `
      <p style="margin:0;font-size:0.84rem">${esc(D.meta.nota_datos)}</p>
      <p style="margin:0;font-size:0.84rem"><strong>Reglas de cálculo:</strong> cada indicador suma numeradores y denominadores antes de dividir (replicando <code>medidas.dax</code> y validado al 100 % contra <code>control_corte_mes12.csv</code>). Los indicadores de alcance <em>Operación</em> conservan su valor global cuando se filtra por célula.</p>
      <p style="margin:0;font-size:0.84rem"><strong>Confidencialidad:</strong> los nombres comerciales de herramientas de la cuenta analizada (<code>PRV-001</code>) se omiten; las prácticas se describen por categoría genérica conforme al registro de evidencias.</p>
    `);
  }

  // Boot
  window.addEventListener("DOMContentLoaded", () => {
    initControls();
    renderAll();
  });
})();
