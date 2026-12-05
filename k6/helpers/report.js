import { BASE_URL, LOAD, OPERATIONS, P95_THRESHOLD_MS, REPORT_DIR } from './config.js';

/**
 * Monta as saídas do fim do teste (handleSummary):
 *   - resumo no terminal
 *   - relatório HTML com análises: <REPORT_DIR>/relatorio-performance.html
 *   - dados brutos do k6:          <REPORT_DIR>/resumo-performance.json
 */
export function buildSummary(data) {
  const result = analyze(data);
  return {
    stdout: renderText(result),
    [`${REPORT_DIR}/relatorio-performance.html`]: renderHtml(result),
    [`${REPORT_DIR}/resumo-performance.json`]: JSON.stringify(data, null, 2),
  };
}

// ------------------------------------------------------------------ análise

function metricValues(data, key) {
  const m = data.metrics[key];
  return m ? m.values : null;
}

function thresholdOk(data, key) {
  const m = data.metrics[key];
  if (!m || !m.thresholds) return null;
  return Object.values(m.thresholds).every((t) => t.ok);
}

const round = (n, d = 2) => (n === undefined || n === null || Number.isNaN(n) ? null : Math.round(n * 10 ** d) / 10 ** d);

function analyze(data) {
  const limit = P95_THRESHOLD_MS;
  const durationSec = data.state.testRunDurationMs / 1000;

  const ops = OPERATIONS.map((op) => {
    const d = metricValues(data, `http_req_duration{name:${op.name}}`) || {};
    const f = metricValues(data, `http_req_failed{name:${op.name}}`) || {};
    const count = d.count || 0;
    const p95 = d['p(95)'];
    return {
      name: op.name,
      method: op.name.split(' ')[0],
      expectedStatus: op.status,
      costNote: op.costNote,
      count,
      rps: count / durationSec,
      avg: d.avg,
      min: d.min,
      med: d.med,
      p90: d['p(90)'],
      p95,
      p99: d['p(99)'],
      max: d.max,
      errorRate: f.rate || 0,
      errors: Math.round((f.rate || 0) * count),
      passed: count > 0 && p95 < limit,
      ratio: p95 / limit,
      spread: d.med > 0 ? p95 / d.med : null,
      totalTimeMs: (d.avg || 0) * count,
    };
  });

  const totalTime = ops.reduce((s, o) => s + o.totalTimeMs, 0) || 1;
  ops.forEach((o) => (o.timeShare = o.totalTimeMs / totalTime));

  const overall = metricValues(data, 'http_req_duration') || {};
  const reqs = metricValues(data, 'http_reqs') || {};
  const failed = metricValues(data, 'http_req_failed') || {};
  const checks = metricValues(data, 'checks') || {};
  const iterations = metricValues(data, 'iterations') || {};
  const vusMax = metricValues(data, 'vus_max') || {};
  const waiting = metricValues(data, 'http_req_waiting') || {};
  const blocked = metricValues(data, 'http_req_blocked') || {};
  const iterDuration = metricValues(data, 'iteration_duration') || {};

  const overallPassed = thresholdOk(data, 'http_req_duration') !== false;
  const opsPassed = ops.filter((o) => o.passed);
  const opsFailed = ops.filter((o) => !o.passed);

  return {
    generatedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    load: LOAD,
    limit,
    durationSec,
    ops,
    opsPassed,
    opsFailed,
    passed: overallPassed && opsFailed.length === 0,
    overall: {
      count: reqs.count || 0,
      rps: reqs.rate || 0,
      avg: overall.avg,
      med: overall.med,
      p90: overall['p(90)'],
      p95: overall['p(95)'],
      p99: overall['p(99)'],
      max: overall.max,
      passed: overallPassed,
      errorRate: failed.rate || 0,
      checksRate: checks.rate,
      checksFails: checks.fails || 0,
      iterations: iterations.count || 0,
      iterationsRate: iterations.rate || 0,
      vusMax: vusMax.max || vusMax.value || LOAD.vus,
      waitingAvg: waiting.avg,
      blockedAvg: blocked.avg,
      iterationP95: iterDuration['p(95)'],
    },
    insights: buildInsights(
      ops,
      {
        p95: overall['p(95)'],
        errorRate: failed.rate || 0,
        waitingAvg: waiting.avg,
        avg: overall.avg,
        blockedAvg: blocked.avg,
        iterationsRate: iterations.rate || 0,
        vus: LOAD.vus,
      },
      limit,
    ),
  };
}

const ms = (v) => (v === undefined || v === null ? '—' : `${round(v, v < 10 ? 2 : 1)} ms`);
const pct = (v, d = 1) => `${round(v * 100, d)}%`;

function buildInsights(ops, overall, limit) {
  const list = [];
  const measured = ops.filter((o) => o.count > 0);
  const byP95 = [...measured].sort((a, b) => b.p95 - a.p95);
  const failed = measured.filter((o) => !o.passed);
  const passed = measured.filter((o) => o.passed);

  // 1. Veredito
  list.push({
    level: failed.length ? 'bad' : 'ok',
    title: 'Veredito',
    text: failed.length
      ? `${passed.length} de ${measured.length} operações ficaram com P(95) abaixo de ${limit} ms. O P(95) geral foi de ${ms(overall.p95)}. O critério de aprovação não foi atingido.`
      : `Todas as ${measured.length} operações ficaram com P(95) abaixo de ${limit} ms. O P(95) geral foi de ${ms(overall.p95)}.`,
  });

  // 2. Operações reprovadas
  if (failed.length) {
    list.push({
      level: 'bad',
      title: 'Operações acima do limite',
      text: failed
        .sort((a, b) => b.p95 - a.p95)
        .map((o) => `${o.name}: P(95) de ${ms(o.p95)} (${round(o.ratio, 1)}× o limite)`)
        .join('; ') + '.',
    });
  }

  // 3. Onde o tempo foi gasto
  const topShare = [...measured].sort((a, b) => b.timeShare - a.timeShare).slice(0, 2);
  if (topShare.length) {
    list.push({
      level: topShare[0].timeShare > 0.4 ? 'warn' : 'info',
      title: 'Onde o tempo foi gasto',
      text: `${topShare.map((o) => `${o.name} respondeu por ${pct(o.timeShare, 0)}`).join(' e ')} de todo o tempo de resposta somado. ${topShare[0].costNote ? `Fator de custo conhecido de ${topShare[0].name}: ${topShare[0].costNote}` : ''}`,
    });
  }

  // 4. Saturação: até a operação mais leve ficou lenta?
  const fastest = byP95[byP95.length - 1];
  if (fastest && byP95.length > 1) {
    const saturated = fastest.p95 > limit * 0.25;
    list.push({
      level: saturated ? 'warn' : 'ok',
      title: 'Saturação do servidor',
      text: saturated
        ? `Até a operação mais rápida (${fastest.name}) teve P(95) de ${ms(fastest.p95)}. Quando operações leves também ficam lentas, o gargalo não é só a operação cara: o servidor inteiro está enfileirando requisições (no Node.js, uma tarefa pesada de CPU bloqueia o event loop para todas).`
        : `A operação mais rápida (${fastest.name}) manteve P(95) de ${ms(fastest.p95)}. Não há sinal de saturação geral do servidor: as lentidões são localizadas.`,
    });
  }

  // 4b. Capacidade: demanda gerada x vazão atendida
  if (overall.vus && overall.iterationsRate) {
    // Cada VU pausa 1 s por iteração; com respostas instantâneas, o platô pediria ~1 iteração/s por VU
    const demand = overall.vus;
    const served = overall.iterationsRate;
    const ratio = served / demand;
    list.push({
      level: ratio < 0.5 ? 'bad' : ratio < 0.85 ? 'warn' : 'ok',
      title: 'Capacidade (demanda × vazão)',
      text:
        `Com ${overall.vus} VUs e 1 s de pausa por iteração, a demanda no platô chega perto de ${demand} iterações/s. ` +
        `A API completou em média ${round(served, 1)} iterações/s (${pct(ratio, 0)} da demanda máxima; a média inclui as rampas). ` +
        (ratio < 0.5
          ? 'A API não acompanhou a carga: as requisições excedentes esperaram na fila, e é isso que eleva o P(95) de todas as operações.'
          : 'A API acompanhou a maior parte da carga.'),
    });
  }

  // 5. Variabilidade (cauda longa)
  // Só conta como cauda longa quando o P(95) é relevante (≥ 20% do limite); variações de poucos ms são ruído
  const spiky = measured.filter((o) => o.spread !== null && o.spread >= 3 && o.p95 >= limit * 0.2).sort((a, b) => b.spread - a.spread);
  list.push({
    level: spiky.length ? 'warn' : 'ok',
    title: 'Variabilidade (P95 ÷ mediana)',
    text: spiky.length
      ? `Cauda longa em ${spiky.map((o) => `${o.name} (${round(o.spread, 1)}×)`).join(', ')}. A maioria das requisições é rápida, mas uma parte espera bem mais. Isso é típico de requisições presas atrás de outras na fila.`
      : 'Nenhuma operação relevante teve P(95) acima de 3× a mediana: os tempos são consistentes.',
  });

  // 6. Leitura x escrita
  const avgOf = (arr) => (arr.length ? arr.reduce((s, o) => s + o.p95, 0) / arr.length : null);
  const reads = measured.filter((o) => o.method === 'GET');
  const writes = measured.filter((o) => o.method !== 'GET');
  if (reads.length && writes.length) {
    const r = avgOf(reads);
    const w = avgOf(writes);
    list.push({
      level: 'info',
      title: 'Leitura × escrita',
      text: `P(95) médio das leituras (GET): ${ms(r)}. P(95) médio das escritas (POST): ${ms(w)}${r > 0 ? ` (${round(w / r, 1)}× as leituras)` : ''}.`,
    });
  }

  // 7. Picos isolados
  const outliers = measured.filter((o) => o.max > o.p95 * 5 && o.max > limit);
  if (outliers.length) {
    list.push({
      level: 'info',
      title: 'Picos isolados',
      text: `Houve requisições muito acima do P(95) em ${outliers.map((o) => `${o.name} (máx. ${ms(o.max)})`).join(', ')}. São poucos casos, mas mostram o pior momento da carga.`,
    });
  }

  // 8. Erros
  const withErrors = measured.filter((o) => o.errors > 0);
  list.push({
    level: withErrors.length ? 'bad' : 'ok',
    title: 'Erros',
    text: withErrors.length
      ? `Taxa geral de erro: ${pct(overall.errorRate, 2)}. Operações com erro: ${withErrors.map((o) => `${o.name} (${o.errors})`).join(', ')}. Requisições com erro distorcem os tempos e devem ser investigadas antes de comparar execuções.`
      : 'Nenhuma requisição falhou: todos os status foram 2xx, e os tempos medidos são de respostas válidas.',
  });

  // 9. Onde o tempo acontece (rede x servidor)
  if (overall.avg > 0 && overall.waitingAvg !== undefined) {
    list.push({
      level: 'info',
      title: 'Rede × processamento',
      text: `Em média, ${pct(overall.waitingAvg / overall.avg, 0)} do tempo de cada requisição foi espera pela resposta do servidor (http_req_waiting). O tempo de conexão foi desprezível (${ms(overall.blockedAvg)} em média). A latência vem do processamento na API, não da rede.`,
    });
  }

  return list;
}

// ------------------------------------------------------------------ terminal

function pad(s, n) {
  s = String(s);
  return s.length >= n ? s : s + ' '.repeat(n - s.length);
}

function renderText(r) {
  const lines = [];
  lines.push('');
  lines.push(`  Compras API — Teste de performance (${r.load.vus} VUs: ${r.load.rampUp} subida, ${r.load.hold} platô, ${r.load.rampDown} descida)`);
  lines.push(`  Critério: P(95) < ${r.limit} ms    Resultado: ${r.passed ? 'APROVADO' : 'REPROVADO'}`);
  lines.push('');
  lines.push(`  ${pad('Operação', 24)}${pad('Req', 7)}${pad('Mediana', 11)}${pad('P(90)', 11)}${pad('P(95)', 11)}${pad('Máx', 11)}${pad('Erros', 7)}Status`);
  for (const o of r.ops) {
    lines.push(
      `  ${pad(o.name, 24)}${pad(o.count, 7)}${pad(ms(o.med), 11)}${pad(ms(o.p90), 11)}${pad(ms(o.p95), 11)}${pad(ms(o.max), 11)}${pad(o.errors, 7)}${o.passed ? 'OK' : 'ACIMA'}`,
    );
  }
  lines.push('');
  lines.push(`  Geral: ${r.overall.count} req (${round(r.overall.rps, 1)} req/s), P(95) ${ms(r.overall.p95)}, erro ${pct(r.overall.errorRate, 2)}, ${r.overall.iterations} iterações`);
  lines.push('');
  for (const i of r.insights) lines.push(`  • ${i.title}: ${i.text}`);
  lines.push('');
  lines.push(`  Relatório HTML: ${REPORT_DIR}/relatorio-performance.html`);
  lines.push('');
  return lines.join('\n');
}

// ------------------------------------------------------------------ HTML

const esc = (v) =>
  String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function renderLoadProfile(load) {
  const toSec = (d) => {
    const m = String(d).match(/^(\d+(?:\.\d+)?)(ms|s|m)$/);
    if (!m) return 0;
    return Number(m[1]) * (m[2] === 'm' ? 60 : m[2] === 'ms' ? 0.001 : 1);
  };
  const up = toSec(load.rampUp);
  const hold = toSec(load.hold);
  const down = toSec(load.rampDown);
  const total = up + hold + down || 1;
  const W = 560;
  const H = 120;
  const x = (s) => 40 + (s / total) * (W - 60);
  const y = (v) => H - 24 - (v / load.vus) * (H - 44);
  const pts = [[0, 0], [up, load.vus], [up + hold, load.vus], [total, 0]].map(([s, v]) => `${x(s)},${y(v)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Perfil de carga">
    <line x1="40" y1="${y(0)}" x2="${W - 20}" y2="${y(0)}" class="axis"/>
    <line x1="40" y1="${y(load.vus)}" x2="${W - 20}" y2="${y(load.vus)}" class="grid"/>
    <polygon points="${pts} ${x(total)},${y(0)} ${x(0)},${y(0)}" class="area"/>
    <polyline points="${pts}" class="line"/>
    <text x="34" y="${y(load.vus) + 4}" class="lbl" text-anchor="end">${load.vus}</text>
    <text x="34" y="${y(0) + 4}" class="lbl" text-anchor="end">0</text>
    <text x="${(x(0) + x(up)) / 2}" y="${H - 6}" class="lbl" text-anchor="middle">subida ${esc(load.rampUp)}</text>
    <text x="${(x(up) + x(up + hold)) / 2}" y="${H - 6}" class="lbl" text-anchor="middle">platô ${esc(load.hold)}</text>
    <text x="${(x(up + hold) + x(total)) / 2}" y="${H - 6}" class="lbl" text-anchor="middle">descida ${esc(load.rampDown)}</text>
  </svg>`;
}

function renderBars(r) {
  const ops = [...r.ops].filter((o) => o.count > 0).sort((a, b) => b.p95 - a.p95);
  const maxVal = Math.max(r.limit * 1.15, ...ops.map((o) => o.p95)) * 1.05;
  const limitPos = (r.limit / maxVal) * 100;
  return `<div class="bars">
    ${ops
      .map(
        (o) => `<div class="bar-row">
      <div class="bar-label"><code>${esc(o.name)}</code></div>
      <div class="bar-track">
        <div class="bar ${o.passed ? 'ok' : 'bad'}" style="width:${Math.max((o.p95 / maxVal) * 100, 0.5)}%"></div>
        <div class="limit" style="left:${limitPos}%"></div>
      </div>
      <div class="bar-value ${o.passed ? 'ok' : 'bad'}">${ms(o.p95)}</div>
    </div>`,
      )
      .join('')}
    <div class="bar-row legend"><div></div><div class="bar-track nobg"><div class="limit-label" style="left:${limitPos}%">limite ${r.limit} ms</div></div><div></div></div>
  </div>`;
}

function renderHtml(r) {
  const o = r.overall;
  const verdict = r.passed ? 'Aprovado' : 'Reprovado';
  const levelIcon = { ok: '✓', bad: '✕', warn: '!', info: 'i' };
  const cards = [
    ['P(95) geral', ms(o.p95), o.passed ? 'ok' : 'bad'],
    ['Operações aprovadas', `${r.opsPassed.length} / ${r.ops.length}`, r.opsFailed.length ? 'bad' : 'ok'],
    ['Requisições', `${o.count}`, ''],
    ['Vazão', `${round(o.rps, 1)} req/s`, ''],
    ['Taxa de erro', pct(o.errorRate, 2), o.errorRate > 0 ? 'bad' : 'ok'],
    ['Iterações', `${o.iterations}`, ''],
  ];

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Relatório de performance — Compras API</title>
<style>
  :root { --bg:#fbfbfa; --fg:#1f2328; --muted:#5d6670; --card:#fff; --line:#e3e5e8; --code:#f2f3f5;
          --ok:#1a7f37; --ok-bg:#e6f4ea; --bad:#c62828; --bad-bg:#fdecea; --warn:#8a5a00; --warn-bg:#fff4d6;
          --info:#2b5fd9; --info-bg:#eaf0fd; --bar-ok:#3fa45b; --bar-bad:#d9534f; }
  @media (prefers-color-scheme: dark) {
    :root { --bg:#16181b; --fg:#e6e8eb; --muted:#9aa3ad; --card:#1e2125; --line:#30353b; --code:#24282d;
            --ok:#5cc97b; --ok-bg:#183424; --bad:#ff7b72; --bad-bg:#3b1d1d; --warn:#e3b341; --warn-bg:#3a2f12;
            --info:#8fb0ff; --info-bg:#1d2a45; --bar-ok:#4cb86a; --bar-bad:#e5675f; }
  }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--fg); font:15px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif; }
  main { max-width:1120px; margin:0 auto; padding:40px 24px 80px; }
  h1 { font-size:26px; margin:0 0 4px; }
  h2 { font-size:19px; margin:44px 0 14px; padding-bottom:6px; border-bottom:1px solid var(--line); }
  .muted { color:var(--muted); }
  code { font-family:ui-monospace,"Cascadia Code",Consolas,monospace; font-size:13px; }
  .head { display:flex; justify-content:space-between; align-items:flex-start; gap:24px; flex-wrap:wrap; }
  .verdict { font-size:15px; font-weight:700; padding:8px 18px; border-radius:99px; }
  .verdict.ok { color:var(--ok); background:var(--ok-bg); } .verdict.bad { color:var(--bad); background:var(--bad-bg); }
  .meta { display:flex; flex-wrap:wrap; gap:6px 22px; margin-top:10px; font-size:14px; color:var(--muted); }
  .meta b { color:var(--fg); font-weight:600; }
  .cards { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:12px; margin:24px 0 8px; }
  .card { background:var(--card); border:1px solid var(--line); border-radius:10px; padding:14px 16px; }
  .card .n { font-size:24px; font-weight:700; font-variant-numeric:tabular-nums; }
  .card .l { color:var(--muted); font-size:13px; }
  .card.ok .n { color:var(--ok); } .card.bad .n { color:var(--bad); }
  .panel { background:var(--card); border:1px solid var(--line); border-radius:10px; padding:18px 20px; }
  .two { display:grid; grid-template-columns:1fr 1fr; gap:16px; }
  @media (max-width:820px) { .two { grid-template-columns:1fr; } }
  svg { width:100%; height:auto; }
  svg .axis { stroke:var(--muted); stroke-width:1; } svg .grid { stroke:var(--line); stroke-dasharray:3 3; }
  svg .area { fill:var(--info-bg); } svg .line { fill:none; stroke:var(--info); stroke-width:2; }
  svg .lbl { fill:var(--muted); font-size:11px; }
  dl.kv { display:grid; grid-template-columns:auto 1fr; gap:6px 16px; margin:0; font-size:14px; }
  dl.kv dt { color:var(--muted); } dl.kv dd { margin:0; font-variant-numeric:tabular-nums; }
  .bars { display:grid; gap:8px; }
  .bar-row { display:grid; grid-template-columns:200px 1fr 90px; gap:12px; align-items:center; }
  .bar-track { position:relative; height:20px; background:var(--code); border-radius:4px; }
  .bar-track.nobg { background:none; height:16px; }
  .bar { height:100%; border-radius:4px; } .bar.ok { background:var(--bar-ok); } .bar.bad { background:var(--bar-bad); }
  .limit { position:absolute; top:-4px; bottom:-4px; width:0; border-left:2px dashed var(--fg); opacity:.55; }
  .limit-label { position:absolute; transform:translateX(-50%); font-size:12px; color:var(--muted); white-space:nowrap; }
  .bar-value { font-variant-numeric:tabular-nums; font-weight:600; text-align:right; font-size:14px; }
  .bar-value.ok { color:var(--ok); } .bar-value.bad { color:var(--bad); }
  @media (max-width:700px) { .bar-row { grid-template-columns:1fr 70px; } .bar-label { grid-column:1 / -1; } }
  .table-wrap { overflow-x:auto; }
  table { border-collapse:collapse; width:100%; font-size:13.5px; }
  th, td { padding:8px 10px; border-bottom:1px solid var(--line); text-align:right; white-space:nowrap; font-variant-numeric:tabular-nums; }
  th { color:var(--muted); font-weight:600; font-size:12.5px; background:var(--card); }
  th:first-child, td:first-child, td.note, th.note { text-align:left; }
  td.note { white-space:normal; min-width:260px; color:var(--muted); font-size:13px; }
  td.p95 { font-weight:700; }
  .badge { display:inline-block; font-size:12px; font-weight:600; padding:2px 9px; border-radius:99px; }
  .badge.ok { color:var(--ok); background:var(--ok-bg); } .badge.bad { color:var(--bad); background:var(--bad-bg); }
  .insights { display:grid; gap:10px; }
  .insight { display:grid; grid-template-columns:28px 1fr; gap:12px; background:var(--card); border:1px solid var(--line); border-radius:10px; padding:14px 16px; }
  .insight .ic { width:26px; height:26px; border-radius:50%; display:grid; place-items:center; font-weight:700; font-size:13px; }
  .insight.ok .ic { color:var(--ok); background:var(--ok-bg); } .insight.bad .ic { color:var(--bad); background:var(--bad-bg); }
  .insight.warn .ic { color:var(--warn); background:var(--warn-bg); } .insight.info .ic { color:var(--info); background:var(--info-bg); }
  .insight h3 { margin:2px 0 4px; font-size:15px; } .insight p { margin:0; }
  footer { margin-top:48px; font-size:13px; color:var(--muted); }
</style>
</head>
<body>
<main>
  <div class="head">
    <div>
      <h1>Relatório de performance — Compras API</h1>
      <div class="meta">
        <span>Executado em <b>${esc(new Date(r.generatedAt).toLocaleString('pt-BR'))}</b></span>
        <span>Servidor <b>${esc(r.baseUrl)}</b></span>
        <span>Duração <b>${round(r.durationSec, 1)} s</b></span>
        <span>Critério <b>P(95) &lt; ${r.limit} ms</b></span>
      </div>
    </div>
    <span class="verdict ${r.passed ? 'ok' : 'bad'}">${verdict}</span>
  </div>

  <div class="cards">
    ${cards.map(([l, n, c]) => `<div class="card ${c}"><div class="n">${esc(n)}</div><div class="l">${esc(l)}</div></div>`).join('')}
  </div>

  <h2>Análise</h2>
  <div class="insights">
    ${r.insights.map((i) => `<div class="insight ${i.level}"><div class="ic">${levelIcon[i.level]}</div><div><h3>${esc(i.title)}</h3><p>${esc(i.text)}</p></div></div>`).join('')}
  </div>

  <h2>P(95) por operação</h2>
  <div class="panel">${renderBars(r)}</div>

  <h2>Detalhes por operação</h2>
  <div class="table-wrap"><table>
    <thead><tr><th>Operação</th><th>Req</th><th>Req/s</th><th>Média</th><th>Mediana</th><th>P(90)</th><th>P(95)</th><th>P(99)</th><th>Máx</th><th>Erros</th><th>% do tempo</th><th>Resultado</th><th class="note">Fator de custo conhecido</th></tr></thead>
    <tbody>
      ${r.ops
        .map(
          (op) => `<tr>
        <td><code>${esc(op.name)}</code></td><td>${op.count}</td><td>${round(op.rps, 1)}</td><td>${ms(op.avg)}</td><td>${ms(op.med)}</td><td>${ms(op.p90)}</td>
        <td class="p95">${ms(op.p95)}</td><td>${ms(op.p99)}</td><td>${ms(op.max)}</td><td>${op.errors}</td><td>${pct(op.timeShare, 0)}</td>
        <td><span class="badge ${op.passed ? 'ok' : 'bad'}">${op.passed ? 'Aprovada' : `${round(op.ratio, 1)}× o limite`}</span></td>
        <td class="note">${esc(op.costNote)}</td></tr>`,
        )
        .join('')}
    </tbody>
  </table></div>

  <h2>Carga e ambiente</h2>
  <div class="two">
    <div class="panel">
      <p class="muted" style="margin-top:0">Perfil de usuários virtuais (VUs)</p>
      ${renderLoadProfile(r.load)}
    </div>
    <div class="panel">
      <dl class="kv">
        <dt>VUs máximos</dt><dd>${o.vusMax}</dd>
        <dt>Iterações</dt><dd>${o.iterations} (${round(o.iterationsRate, 2)}/s)</dd>
        <dt>P(95) de uma iteração completa</dt><dd>${ms(o.iterationP95)}</dd>
        <dt>Tempo de resposta geral</dt><dd>média ${ms(o.avg)} · mediana ${ms(o.med)} · P(90) ${ms(o.p90)} · P(99) ${ms(o.p99)} · máx. ${ms(o.max)}</dd>
        <dt>Checks (status 2xx esperado)</dt><dd>${o.checksRate !== undefined ? pct(o.checksRate, 2) : '—'} aprovados${o.checksFails ? ` · ${o.checksFails} falhas` : ''}</dd>
        <dt>Fluxo por iteração</dt><dd>10 requisições, uma por operação, e 1 s de pausa no fim</dd>
      </dl>
    </div>
  </div>

  <footer>Gerado pelo handleSummary do k6 (<code>k6/helpers/report.js</code>). Os dados brutos estão em <code>resumo-performance.json</code>, na mesma pasta.</footer>
</main>
</body>
</html>
`;
}
