'use strict';
const tests = experiments.pairs.map(pair => pair.map(linear))
const repeats = experiments.repetitions

function experiment() {
  $('body').innerHTML = `<section class="card"><div class="between cardhead wrap"><div><h2>Perbandingan BFS dan A*</h2><p class="hint">${tests.length} pasangan titik · ${repeats} pengulangan per metode · ${2*tests.length*repeats} pencarian</p></div><div class="row wrap"><button id="csv" onclick="download()">${ic('download')} Ekspor CSV</button><button class="primary" id="runTest" onclick="run()">${ic('play')} Jalankan uji</button></div></div>
 <div class="pad"><div class="widget copy">Uji memakai salinan tetap peta acuan dari konfigurasi. Perubahan editor tidak memengaruhi uji. Waktu Python mencakup pencarian dan rekonstruksi jalur. Animasi serta transfer data tidak dihitung.</div></div>
 <div id="comparison"></div><div class="tablewrap"><table><thead><tr>${['Kasus','Awal → tujuan','Metode','Langkah','Biaya','Simpul','Rerata (ms)','Rute'].map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody id="tt"></tbody></table></div></section>`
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
  if (results.length) $('comparison').innerHTML = `<div class="pad"><h2>Biaya perjalanan</h2><p class="hint">Biru untuk BFS · Hijau untuk A*</p>${tests.map((_,i)=>`<div class="row" style="margin-top:10px"><b>P${i+1}</b><div style="flex:1">${results.slice(i*2,i*2+2).map((r,j)=>`<div class="row"><i style="width:${90*r.c/Math.max(1,...results.map(x=>x.c))}%;height:7px;border-radius:6px;background:var(--${j?'mint':'blue'})"></i><span class="mono">${r.c??'—'}</span></div>`).join('')}</div></div>`).join('')}</div>`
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
