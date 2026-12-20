'use strict';
const tests = experiments.pairs.map(pair => pair.map(linear))
const repeats = experiments.repetitions

function experiment() {
  $('body').innerHTML = `<section class="card"><div class="between cardhead wrap"><div><h2>Perbandingan BFS dan A*</h2><p class="hint">${tests.length} pasangan titik · ${repeats} pengulangan per metode · ${2*tests.length*repeats} pencarian</p></div><div class="row wrap"><button id="csv" onclick="download()">${ic('download')} Ekspor CSV</button><button class="primary" id="runTest" onclick="run()">${ic('play')} Jalankan uji</button></div></div>
 <div class="pad copy">Peta acuan tetap terpisah dari editor. Waktu uji hanya mencakup pencarian Python dan rekonstruksi jalur.</div>
 <div id="comparison"></div><div class="between cardhead wrap"><h2>Hasil per rute</h2><small>Acuan · PY05 · Rerata ${repeats} uji</small></div><div class="tablewrap"><table><thead><tr>${['Kasus','Awal → tujuan','Metode','Langkah','Biaya','Simpul','Rerata (ms)','Rute'].map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody id="tt"></tbody></table></div></section>`
  report()
}

async function run() {
  const button = $('runTest')
  button.disabled = true
  try {
    const rows = await post('experiments')
    results = rows.map(r => ({
      i:r.case-1, m:r.method, s:linear(r.start), t:linear(r.goal),
      path:r.path.map(linear), n:r.steps, c:r.cost, examined:r.examined,
      avg:r.mean_ms, durations:r.durations_ns
    }))
    if (page === 3) report()
    toast((tests.length * repeats * 2) + ' pencarian Python selesai')
  } catch(error) { toast(error.message) }
  finally {button.disabled = false}
}

function report() {
  $('csv').disabled = !results.length
  $('tt').innerHTML = results.length ? results.map((r, j) => `<tr><td>P${r.i+1}</td><td>${coord(r.s)} → ${coord(r.t)}</td><td class="${j%2?'mint':'blue'}">${r.m}</td><td>${r.n??'—'}</td><td>${r.c??'—'}</td><td>${r.examined}</td><td>${r.avg.toFixed(4)}</td><td><button class="textbtn" onclick="routeInfo(${j})">Lihat ↗</button></td></tr>`).join('') : tests.map(([s, t], i) => `<tr><td>P${i+1}</td><td>${coord(s)} → ${coord(t)}</td><td colspan="6">Belum diuji</td></tr>`).join('')
  if (results.length) compare()
}

let metric = 'c', caseIndex = Math.min(3, tests.length - 1)
const measures = {c:'Biaya', n:'Langkah', examined:'Simpul', avg:'Waktu (ms)'}

function compare() {
  const pair = results.filter(r => r.i === caseIndex)
  const max = Math.max(0.000001, ...results.map(r => r[metric]))
  const value = r => r[metric] == null ? '—' : metric === 'avg' ? r.avg.toFixed(4) : r[metric]
  $('comparison').innerHTML = `<div class="analysis pad">
    <section><div class="between wrap"><h2>Perbandingan</h2>
    <select aria-label="Metrik" onchange="metric=this.value;compare()">
    ${Object.entries(measures).map(([key,name]) => `<option value="${key}" ${metric===key?'selected':''}>${name}</option>`).join('')}</select></div>
    <p class="hint">Pilih kasus untuk melihat kedua jalur pada peta acuan.</p>
    ${tests.map((_,i) => `<button class="bars" aria-pressed="${caseIndex===i}" onclick="caseIndex=${i};compare()">
      <b>P${i+1}</b><span>${results.filter(r=>r.i===i).map(r => `<span class="bar ${r.m==='BFS'?'blue':'mint'}"><span>${r.m}</span><i style="width:${100*r[metric]/max}%"></i><b>${value(r)}</b></span>`).join('')}</span>
      </button>`).join('')}
    </section>
    <section><h2>P${caseIndex+1} · ${coord(pair[0].s)} → ${coord(pair[0].t)}</h2>
    <div class="routePair">${pair.map(r => `<div class="${r.m==='BFS'?'blue':'mint'}"><strong>${r.m}</strong>${routeMap(r)}
    <b>${r.n ?? '—'} langkah · Biaya ${r.c ?? '—'}</b></div>`).join('')}</div>
    <p class="hint">Lingkaran menandai awal, kotak menandai tujuan. Ubin biru adalah lantai basah.</p>
    </section></div>`
}

// Dua SVG memakai skala dan potongan peta yang identik agar biaya dapat ditelusuri.
function routeMap(r) {
  const points = r.path.map(k => xy(k).map(v => v + .5).join(',')).join(' ')
  const [sx,sy] = xy(r.s), [tx,ty] = xy(r.t)
  const tiles = Array.from(blueprint.join(''), (tile,k) => {
    const color = ({'#':'#445976','F':'#ff7943','~':'#1e6597','S':'#396e89','E':'#217060'})[tile]
    return color ? `<rect x="${k%25}" y="${Math.floor(k/25)}" width=".96" height=".96" fill="${color}"/>` : ''
  }).join('')
  return `<svg viewBox="0 0 25 25" role="img" aria-label="Jalur ${r.m} dari ${coord(r.s)} ke ${coord(r.t)}">
    ${tiles}
    <polyline points="${points}" stroke="currentColor" stroke-linejoin="round" stroke-width=".38" fill="none"/>
    <circle cx="${sx+.5}" cy="${sy+.5}" r=".55" fill="white"/>
    <rect x="${tx}" y="${ty}" width="1" height="1" fill="currentColor"/></svg>`
}

function routeInfo(j) {
  let r = results[j];
  if (!r.path.length) return toast('Tujuan tidak terjangkau.')
  modal('P' + (r.i + 1) + ' · ' + r.m, '<p>' + r.path.map(coord).join(' → ') + '</p><p>' + r.n + ' langkah · Biaya ' + r.c + ' · ' + r.examined + ' simpul diperiksa</p>')
}

function download() {
  let csv = ['skenario,versi,kasus,metode,ulangan,langkah,biaya,simpul,waktu_ms,rute', ...results.flatMap(r => r.durations.map((ns, j) => ['acuan', 'PY05', 'P' + (r.i + 1), r.m, j + 1, r.n, r.c, r.examined, (ns/1e6).toFixed(6), '"' + r.path.map(coord).join(' -> ') + '"'].join(',')))].join('\r\n')
  let a = document.createElement('a');
  a.download = 'FireMind-eksperimen.csv';
  a.href = URL.createObjectURL(new Blob([csv], {
    type: 'text/csv'
  }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
