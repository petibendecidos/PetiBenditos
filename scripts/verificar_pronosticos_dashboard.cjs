// Ejecutar con: node scripts/verificar_pronosticos_dashboard.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const folder = path.join(root, "docs/entregas-2026-11-30/dashboard-cio-integral");
const context = vm.createContext({ window: { addEventListener() {} }, localStorage: { getItem() { return null; } } });
vm.runInContext(fs.readFileSync(path.join(folder, "data.js"), "utf8"), context);
const code = fs.readFileSync(path.join(folder, "app.js"), "utf8").replace(
  'window.addEventListener("DOMContentLoaded",',
  'window.forecastChecks = {computeForecast, computeKpiAt}; window.addEventListener("DOMContentLoaded",'
);
assert.notEqual(code, fs.readFileSync(path.join(folder, "app.js"), "utf8"));
vm.runInContext(code, context);
const data = context.window.CIO_DATA;
const { computeForecast, computeKpiAt } = context.window.forecastChecks;
const originalFacts = data.fact_medicion;
const close = (actual, expected, tolerance = 1e-8) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);

// Contraste de los indicadores existentes con el control oficial de la entrega.
const csv = fs.readFileSync(path.join(root, "docs/entregas-2026-11-16/dashboard-iso38500/datos/control_corte_mes12.csv"), "utf8").trim().split(/\r?\n/);
const headers = csv.shift().split(",");
for (const line of csv) {
  const expected = Object.fromEntries(line.split(",").map((value, index) => [headers[index], value]));
  const indicator = data.dim_indicador.find((item) => item.id_indicador === expected.id_indicador);
  const actual = computeKpiAt(indicator, 12, "TODAS");
  for (const field of ["valor", "meta", "cumplimiento"]) {
    if (!expected[field]) assert.equal(actual[field], null);
    else close(actual[field], Number(expected[field]), 0.051);
  }
  assert.equal(actual.estado, expected.estado);
  assert.equal(actual.mesUltimo, expected.mes_ultimo_reporte ? Number(expected.mes_ultimo_reporte) : null);
}

function fixture(values, { months = values.map((_, index) => index + 1), unit = "h", id = "TEST-FORECAST" } = {}) {
  const indicator = { ...data.dim_indicador[0], id_indicador: id, unidad: unit, escala: 1, nivel: "Operación", meta_mes12: 50, meta_mes24: 75 };
  // Datos controlados exclusivamente en memoria; no se cambia ningún archivo.
  data.fact_medicion = values.map((value, index) => ({ id_indicador: id, mes: months[index], id_celula: "OPE", estado_reporte: "Reportado", numerador: value, denominador: 1 }));
  return indicator;
}

let indicator = fixture(Array.from({ length: 12 }, (_, index) => 10 + 2 * (index + 1)));
let forecast = computeForecast(indicator, 12, "TODAS", 3);
assert.equal(forecast.eligible, true);
assert.equal(forecast.method, "linear");
[36, 38, 40].forEach((value, index) => close(forecast.future[index].value, value));
close(forecast.scores.linear, 0);
close(forecast.scores.naive, 6);
close(forecast.holdoutError, 0);
assert.equal(forecast.validation.filter((row) => row.role === "Prueba reservada").length, 1);

// La prueba reservada no interviene en los errores usados para elegir el modelo.
const selectedMethod = forecast.method;
const selectionScores = JSON.stringify(forecast.scores);
data.fact_medicion[11].numerador += 100;
forecast = computeForecast(indicator, 12, "TODAS", 3);
assert.equal(forecast.method, selectedMethod);
assert.equal(JSON.stringify(forecast.scores), selectionScores);
close(forecast.holdoutError, 100);

// Ninguna observación posterior al corte puede cambiar el resultado en ese corte.
const atNine = JSON.stringify(computeForecast(indicator, 9, "TODAS", 3));
data.fact_medicion.filter((row) => row.mes > 9).forEach((row) => { row.numerador += 10000; });
assert.equal(JSON.stringify(computeForecast(indicator, 9, "TODAS", 3)), atNine);

indicator = fixture(Array(12).fill(42));
forecast = computeForecast(indicator, 12, "TODAS", 3);
assert.equal(forecast.method, "naive", "Los empates deben conservar el método de referencia");
assert.ok(forecast.future.every((point) => point.value === 42 && point.lower === 42 && point.upper === 42));
assert.equal(computeForecast(indicator, 12, "TODAS", 3, "linear").method, "linear");

indicator = fixture(Array.from({ length: 12 }, (_, index) => 8 * (index + 1)), { unit: "%" });
forecast = computeForecast(indicator, 12, "TODAS", 3, "linear");
assert.ok(forecast.future.every((point) => point.value === 100 && point.upper <= 100 && point.lower >= 0));
indicator = fixture(Array.from({ length: 12 }, (_, index) => 120 - 10 * index));
forecast = computeForecast(indicator, 12, "TODAS", 3, "linear");
assert.ok(forecast.future.every((point) => point.value === 0 && point.lower >= 0));

indicator = fixture([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 50], { unit: "%", id: "KPI-01" });
forecast = computeForecast(indicator, 12, "TODAS", 3, "linear");
assert.ok(forecast.future.every((point) => point.value >= 50 && point.lower >= 50), "La ejecución acumulada no puede disminuir");

indicator = fixture([10, 20, 30, 40], { months: [3, 6, 9, 12], unit: "%" });
forecast = computeForecast(indicator, 12, "TODAS", 3);
assert.equal(forecast.observed.length, 4);
assert.equal(forecast.history.length, 1);
assert.equal(forecast.eligible, false, "No se deben rellenar los meses sin reporte");
indicator = fixture(Array(12).fill(1), { unit: "sí/no" });
assert.equal(computeForecast(indicator, 12, "TODAS").eligible, false);
indicator = fixture([1, 2, 3, 4, 5, 6, 7]);
assert.equal(computeForecast(indicator, 7, "TODAS", 1).eligible, true);
assert.equal(computeForecast(indicator, 7, "TODAS", 3).eligible, false);
assert.equal(computeForecast(indicator, 8, "TODAS", 1).eligible, false, "Se requiere reporte en el mes de corte");

data.fact_medicion = originalFacts;
let cases = 0;
const cells = ["TODAS", ...data.dim_celula.filter((cell) => cell.id_celula !== "OPE").map((cell) => cell.id_celula)];
for (const indicator of data.dim_indicador) {
  for (const cell of cells) {
    for (let cut = 1; cut <= 12; cut++) {
      for (let horizon = 1; horizon <= 3; horizon++) {
        const result = computeForecast(indicator, cut, cell, horizon);
        assert.ok(result.observed.every((point) => point.month <= cut));
        assert.equal(result.referenceMonth, cut + horizon <= 12 ? 12 : 24);
        if (result.eligible) {
          assert.ok(result.history.length >= horizon + 6);
          assert.equal(result.last.month, cut);
          assert.equal(result.validation.length, 4);
          for (const row of result.validation) {
            assert.equal(row.month - row.origin, horizon);
            assert.ok(row.trainMonths.every((month) => month <= row.origin && month < row.month));
            assert.ok(row.trainMonths.length >= 3 && row.trainMonths.length <= 6);
          }
          assert.equal(result.future.length, horizon);
          for (const point of result.future) {
            assert.ok(point.month > cut);
            assert.ok(Number.isFinite(point.value));
            assert.ok(point.lower <= point.value && point.value <= point.upper);
            assert.ok(point.maxError >= 0);
          }
        } else {
          assert.equal(result.future.length, 0);
          assert.equal(result.validation.length, 0);
          assert.ok(result.reason);
        }
        cases++;
      }
    }
  }
}
console.log(JSON.stringify({ result: "PASS", existingIndicators: csv.length, forecastCases: cases, checks: ["tendencia conocida", "referencia constante", "corte temporal", "prueba reservada", "límites de dominio", "datos insuficientes", "sin imputación", "metas originales"] }));
