'use strict';

function lab() {
  let v = victims[selected];
  if (v.state) v = victims.find(x => !x.state)
  if (!v) {
    $('body').innerHTML = '<div class="card pad">Semua korban telah ditangani. Ulangi simulasi untuk menguji masukan.</div>';
    return
  }
  selected = v.id - 1
  $('body').innerHTML = `<div class="labgrid">
 <div class="stack"><section class="card pad form">${title('lab','Masukan fuzzy')}
 <select aria-label="Korban" onchange="selectVictim(+this.value)">${victims.filter(x=>!x.state).map(x=>`<option value="${x.id}" ${v===x?'selected':''}>Korban ${x.id} · ${coord(x.k)}</option>`).join('')}</select>
 ${[['Kesehatan','h'],['Bahaya','d']].map(([t,k])=>`<div><label class="between" for="${k}">${t}<b class="mono" id="${k}Val"></b></label><input oninput="preview()" type="range" id="${k}" min="0" max="100" value="${v[k]}"></div>`).join('')}
 <div><small>Contoh masukan</small><div class="samples row">${[['Aman',90,10],['Sedang',50,50],['Kritis',10,90]].map(([name,h,d])=>`<button onclick="preset(${h},${d})">${name}</button>`).join('')}</div></div>
 <button class="primary" onclick="applyF(false)" ${ended?'disabled':''}>Terapkan ke simulasi</button><button onclick="applyF(true)" ${ended?'disabled':''}>Pulihkan nilai simulasi</button>
 <small>${v.eta==null?'Api tidak diprediksi mencapai sel ini.':'BFS memperkirakan api tiba dalam '+v.eta+' detik tanpa intervensi.'}</small><small id="manual">${v.manual!=null?'Nilai manual aktif':'Menggunakan nilai simulasi'}</small></section>
 <section class="card pad"><h2>Uji perubahan target</h2><p class="copy" style="margin:12px 0">Contoh terpisah dengan dua korban berjarak sama dan kesehatan 90. Ubah bahaya untuk melihat keputusan pertama.</p><button onclick="pairTest()">Tukar bahaya 4 dan 5</button><p id="pair" class="hint" role="status"></p></section></div>
 <section class="card"><div class="cardhead">${title('chart','Fungsi keanggotaan')}</div><div id="plots"></div></section>
 <div class="stack"><section class="card pad"><div class="between"><h2>Prioritas evakuasi</h2><span class="tag">MAMDANI</span></div><div class="big mint" id="score"></div><div class="meter"><i id="scoreBar"></i></div><p class="copy" id="decision" aria-live="polite"></p></section>
 <section class="card pad"><h2>Sembilan aturan</h2><div class="rules" id="rules"></div><p class="copy">Baris menunjukkan kesehatan (H), kolom menunjukkan bahaya (D). Angka hijau menunjukkan kekuatan aturan aktif.</p><p class="hint">AND minimum · Agregasi maksimum · Defuzzifikasi centroid</p></section>
 <section class="card pad"><h2>Penelusuran rute</h2><p class="copy" style="margin:10px 0">Lihat simpul yang diperiksa oleh ${method} untuk target misi saat ini.</p><button onclick="inspect=true;go(0)">${ic('eye')} Lihat di peta</button></section></div></div>`
  preview()
}
let flip = false

function preset(h, d) {
  $('h').value = h
  $('d').value = d
  return preview()
}

let previewNumber = 0
async function pairTest() {
  flip = !flip
  const a = flip ? 90 : 10, b = 100 - a
  const el = $('pair')
  try {
    const [p, q] = await Promise.all([a,b].map(danger => post('fuzzy', {health:90, danger})))
    el.textContent = 'D4 = ' + a + ' · D5 = ' + b + ' → Korban ' +
      (p.score > q.score ? 4 : 5) + ' dipilih. Skor ' + num(p.score) + ' vs ' + num(q.score) + '. Uji terpisah dari misi.'
  } catch (error) { toast(error.message) }
}

async function preview() {
  const id = ++previewNumber
  const h = +$('h').value, d = +$('d').value
  $('hVal').textContent = h
  $('dVal').textContent = d
  let result
  try { result = await post('fuzzy', {health:h, danger:d}) }
  catch(error) { if (id === previewNumber && page === 2) toast(error.message); return }
  if (id !== previewNumber || page !== 2) return
  const {score, rules, aggregate, active} = result
  $('scoreBar').style.width = score + '%'
  $('score').textContent = num(score) + ' / 100'
  $('decision').textContent = h === 0 ? 'Kesehatan nol hanya untuk uji fungsi.' : 'Korban ' + (selected + 1) + ' · ' + active.length + ' aturan aktif. Skor dalam misi ' + num(victims[selected].p) + '. Tekan Terapkan untuk memperbaruinya.'
  let names = ['Rendah', 'Sedang', 'Tinggi'],
    health = ['Kritis', 'Sedang', 'Sehat']
  $('rules').innerHTML = ['H / D', ...names].map(x => '<div>' + x + '</div>').join('') + rules.map((row, i) => '<div>' + health[i] + '</div>' + row.map((k, j) => `<div class="${active.includes(1 + i*3 + j)?'live':''}">${names[k]}${active.includes(1+i*3+j)?'<strong>'+num(Math.min(result.health[i],result.danger[j]))+'</strong>':''}</div>`).join('')).join('')
  $('plots').innerHTML = [
    ['Kesehatan', h],
    ['Bahaya', d],
    ['Prioritas', score]
  ].map(([t, x], i) => `<div class="chart"><div class="between"><b>${t}</b><span class="mono">${num(x)}</span></div><svg viewBox="0 0 380 123" role="img" aria-label="Grafik ${t}"><g stroke="#364559"><path d="M28 13H368M28 54H368M28 95H368M28 13V95"/></g>
 ${i===2?'<polygon fill="#58dec039" points="28,95 '+Array.from({length:101},(_,u)=>(28+3.4*u)+','+(95-82*aggregate[u])).join(' ')+' 368,95"/>':''}
 ${(i===1 ? ['28,13 62,13 130,95','62,95 130,13 198,13 300,95','198,95 300,13 368,13'] :
    ['28,13 96,13 198,95','96,95 198,13 300,95','198,95 300,13 368,13']).map((p,j)=>`<polyline fill="none" points="${p}" stroke="${['#65baff','#ffc366','#ff8149'][j]}" stroke-width="2.5"/>`).join('')}
 <path stroke="white" stroke-dasharray="4 3" d="M${28+x*3.4} 5v92"/><g fill="#aab9cb" font-size="11" text-anchor="middle"><text x="11" y="18">1</text><text x="11" y="97">0</text>${(i===1?[0,10,30,50,80,100]:[0,20,50,80,100]).map(n=>`<text x="${28+3.4*n}" y="112">${n}</text>`).join('')}</g></svg><div class="between muted">${(i?names:health).map((n,j)=>`<span class="${['blue','gold','hot'][j]}">● ${n} ${num([result.health,result.danger,result.levels][i][j])}</span>`).join('')}</div></div>`).join('')
}

async function applyF(restore) {
  const victim = selected + 1
  const health = +$('h').value, danger = +$('d').value
  if (!restore && !health) return toast('Gunakan H di atas nol untuk korban hidup.')
  if (await send(restore ? 'restore' : 'inputs', {victim, health, danger})) {
    toast('Nilai ' + (restore ? 'dipulihkan' : 'diterapkan') + ' · ' + (plan?.name || 'Tidak ada rute'))
  }
}
