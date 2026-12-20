'use strict';
const tests = experiments.pairs.map(pair => pair.map(linear))
const repeats = experiments.repetitions

function experiment() {
  $('body').innerHTML = `<section class="card"><div class="between cardhead wrap"><div><h2>Perbandingan BFS dan A*</h2><p class="hint">${tests.length} pasangan titik · ${repeats} pengulangan per metode · ${2*tests.length*repeats} pencarian</p></div><div class="row wrap"><button id="csv" onclick="download()">${ic('download')} Ekspor CSV</button><button class="primary" onclick="run()">${ic('play')} Jalankan uji</button></div></div>
 <div class="pad"><div class="widget copy">Uji memakai peta acuan Tahap 2 yang dibekukan. Perubahan editor tidak memengaruhi uji. Waktu berasal dari JavaScript di browser dan dapat dibulatkan menjadi nol. Gunakan hasil Python untuk laporan akhir.</div></div>
 <div id="comparison"></div><div class="tablewrap"><table><thead><tr>${['Kasus','Awal → tujuan','Metode','Langkah','Biaya','Simpul','Rerata (ms)','Rute'].map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody id="tt"></tbody></table></div></section>`
  report()
}

function run() {
  const old = [grid, smoke];
  results = []
  try {
    grid = blueprint.join('').split('');
    smoke = Array(625).fill(0)
    for (let k of flames())
      for (let j of near(k))
        if (grid[j] !== '#') {
          smoke[j] = 2;
          for (let l of near(j))
            if (grid[l] !== '#' && !smoke[l]) smoke[l] = 1
        }
    tests.forEach(([s, t], i) => ['BFS', 'A*'].forEach(m => {
      let reps = Array.from({
        length: repeats
      }, () => search(s, t, m));
      results.push({
        i,
        m,
        s,
        t,
        reps,
        ...reps[0],
        avg: reps.reduce((a, r) => a + r.ms, 0) / repeats
      })
    }))
  } finally {
    [grid, smoke] = old
  }
  report();
  toast((tests.length * repeats * 2) + ' pencarian selesai')
}

function report() {
  $('csv').disabled = !results.length
  $('tt').innerHTML = results.length ? results.map((r, j) => `<tr><td>P${r.i+1}</td><td>${coord(r.s)} → ${coord(r.t)}</td><td class="${j%2?'mint':'blue'}">${r.m}</td><td>${r.n}</td><td>${r.c}</td><td>${r.seen.length}</td><td>${r.avg.toFixed(4)}</td><td><button class="textbtn" onclick="routeInfo(${j})">Lihat ↗</button></td></tr>`).join('') : tests.map(([s, t], i) => `<tr><td>P${i+1}</td><td>${coord(s)} → ${coord(t)}</td><td colspan="6">Belum diuji</td></tr>`).join('')
  if (results.length) $('comparison').innerHTML = `<div class="pad"><h2>Biaya perjalanan</h2><p class="hint">Biru untuk BFS · Hijau untuk A*</p>${tests.map((_,i)=>`<div class="row" style="margin-top:10px"><b>P${i+1}</b><div style="flex:1">${results.slice(i*2,i*2+2).map((r,j)=>`<div class="row"><i style="width:${90*r.c/Math.max(...results.map(x=>x.c))}%;height:7px;border-radius:6px;background:var(--${j?'mint':'blue'})"></i><span class="mono">${r.c}</span></div>`).join('')}</div></div>`).join('')}</div>`
}

function routeInfo(j) {
  let r = results[j];
  modal('P' + (r.i + 1) + ' · ' + r.m, '<p>' + r.path.map(coord).join(' → ') + '</p><p>' + r.n + ' langkah · Biaya ' + r.c + ' · ' + r.seen.length + ' simpul diperiksa</p>')
}

function download() {
  let csv = ['skenario,versi,kasus,metode,ulangan,langkah,biaya,simpul,waktu_ms,rute', ...results.flatMap(r => r.reps.map((a, j) => ['acuan', 'UI04', 'P' + (r.i + 1), r.m, j + 1, a.n, a.c, a.seen.length, a.ms.toFixed(6), '"' + a.path.map(coord).join(' -> ') + '"'].join(',')))].join('\r\n')
  let a = document.createElement('a');
  a.download = 'FireMind-prototipe.csv';
  a.href = URL.createObjectURL(new Blob([csv], {
    type: 'text/csv'
  }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
