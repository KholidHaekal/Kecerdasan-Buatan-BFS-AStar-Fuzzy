'use strict';
const tabs = ['Simulasi', 'Editor peta', 'Lab algoritma', 'Eksperimen']

function go(p) {
  pauseMission();
  page = p;
  hoverCell = null;
  render()
  window.scrollTo(0, 0)
}

function render() {
  $('nav').innerHTML = tabs.map((t, i) => `<button class="${page===i?'on':''}" ${page===i?'aria-current="page"':''} onclick="go(${i})">${ic(['grid','edit','lab','chart'][i])}${t}</button>`).join('')
  $('main').innerHTML = `<div class="between pagehead"><div class="row"><h1>${['Simulasi evakuasi','Editor peta','Laboratorium algoritma','Eksperimen pencarian'][page]}</h1><span id="status"></span></div><div class="row">${page<2?`<select aria-label="Skenario" onchange="scene=+this.value;reset()"><option value="0">Gedung A · Acuan</option><option value="1" ${scene?'selected':''}>Gedung A · Dinamis</option></select><button onclick="reset()">${ic('reset')} Ulang</button>`:`<button onclick="go(0)">${ic('map')} Kembali ke simulasi</button>`}</div></div><div id="body"></div>`
  if (page === 2) return lab()
  if (page === 3) return experiment()
  $('body').innerHTML = `<div class="board ${page?'editor':''}">
 <div class="stack left">
 ${page?`<section class="card pad">${title('edit','Alat penyunting')}<div class="toolset">${[['#','wall','Tembok'],['F','flame','Api'],['~','water','Lantai basah'],['.','grid','Lantai biasa']].map(([s,i,n])=>`<button class="${s===tool?'on':''}" onclick="tool='${s}';render()">${ic(i)}${n}</button>`).join('')}</div><div class="row history"><button id="undo" onclick="send('edit',{},'undo')">${ic('reset')}Urungkan</button><button id="redo" onclick="send('edit',{},'redo')">${ic('redo')}Ulangi</button></div><p class="copy">Klik sel untuk mengubah medan. Gunakan lantai biasa sebagai penghapus. Robot, korban, tepi dan stasiun dilindungi.</p><button style="width:100%;margin-top:14px" class="primary" onclick="go(0)">Gunakan peta</button><p class="hint">Perubahan berlaku sampai simulasi diulang.</p></section>`:`<section class="card"><div class="between cardhead">${title('robot','Unit robot')}<span class="tag mono">FM-01</span></div><div class="robotart">${art}<span id="seats"></span><span class="mono" id="position"></span></div><div id="unit" class="pad"></div></section>`}
 <section class="card events"><div class="between cardhead">${title('activity','Log aktivitas')}<span class="mint" id="efficiency" title="Laju evakuasi per menit simulasi"></span></div><div id="feed" class="feed"></div></section></div>
 <section class="card mapcard" id="mapcard">
 <div class="between cardhead"><div class="title">${title('map','Peta misi')} <small class="mono">25 × 25</small></div><div class="row">${iconBtn('eye','Tampilkan simpul yang diperiksa','layer(0)',inspect)}${iconBtn('layers','Bahaya dan prediksi api BFS','layer(1)',heat)}${iconBtn('expand','Perbesar peta','bigMap()')}</div></div>
 <div class="mapZone"><div class="mapFrame"><div id="forecastKey" ${heat?'':'hidden'}>Merah · bahaya &nbsp; ◇ · api dalam ${settings.fire_interval*3} dtk</div><canvas id="map" width="1250" height="1250" tabindex="0" aria-label="Peta 25 kali 25. Gunakan tombol panah dan Enter untuk memilih sel."></canvas><div id="tip" hidden></div><div id="finish" hidden></div></div></div>
 <div class="legend">${[['robot','Robot','hot'],['person','Korban','gold'],['flame','Api','hot'],['water','Isi ulang','blue'],['cross','Evakuasi','mint'],['route','Rute','mint']].map(([i,t,c])=>`<span>${ic(i,c)}${t}</span>`).join('')}</div>
 <div class="timeline"><i id="progress"></i></div><div class="between controls">${page?'<span id="cellInfo" class="mono">Pilih sel untuk menyunting</span>':`<div class="timer">${ic('clock','muted')}<div><span id="time"></span><small> / ${clock(settings.time_limit)}</small><div id="remaining"></div></div></div><div class="row"><select aria-label="Kecepatan simulasi" onchange="rate=+this.value;if(running){pauseMission();play()}">${[.5,1,2,4,8].map(n=>`<option ${n===rate?'selected':''} value="${n}">${n}×</option>`).join('')}</select><button id="step" title="Satu langkah" aria-label="Satu langkah" onclick="tick()">${ic('step')}</button><button class="primary" id="play" onclick="play()"></button></div>`}</div></section>
 <div class="stack">
 <section class="card pad"><div class="between">${title('route','Pencarian rute')}<button class="textbtn" onclick="summary()">Statistik ↗</button></div>
 <div class="seg">${['BFS','A*'].map(m=>`<button class="${method===m?'on':''}" aria-pressed="${method===m}" onclick="changeMethod('${m}')">${m==='BFS'?m:'A* (A-Star)'}</button>`).join('')}</div>
 <div id="reason" role="status"></div><div class="stats" id="metrics"></div><p class="hint" id="elapsed"></p></section>
 <section class="card ranking"><div class="between cardhead">${title('users','Prioritas korban')}<button class="textbtn" onclick="go(2)">Fuzzy ↗</button></div>
 <div class="between listhead"><span>Korban</span><span title="Kesehatan">Sehat</span><span>Bahaya</span><span>Skor</span></div><div class="people" id="people"></div><p class="hint">Pilih korban untuk menguji skor Fuzzy.</p></section>
 </div></div>`
  hoverCell = null
  let m = $('map');
  m.onclick = e => {
    cursor = cell(e)
    showCell(cursor)
    activate(cursor)
  }
  m.onpointermove = e => {
    let k = cell(e);
    if (k !== hoverCell) showCell(k)
  }
  m.onpointerleave = () => {
    showCell(null)
  }
  m.onkeydown = e => {
    let d = {
      ArrowUp: -25,
      ArrowDown: 25,
      ArrowLeft: -1,
      ArrowRight: 1
    } [e.key];
    if (d) {
      e.preventDefault();
      if (near(cursor).includes(cursor + d)) cursor += d;
      showCell(cursor)
    }
    if (e.key === 'Enter') activate(cursor)
  }
  m.onfocus = () => showCell(hoverCell ?? cursor)
  m.onblur = () => showCell(null)
  refresh()
}
let cursor = E

function cell(e) {
  let b = $('map').getBoundingClientRect();
  return Math.floor((e.clientX - b.left) * 25 / b.width) + 25 * Math.floor((e.clientY - b.top) * 25 / b.height)
}

function desc(k) {
  let v = victims.find(v => v.k === k && !v.state)
  const future = forecast[k] > 0 ? ' · Api dalam ' + forecast[k] + ' dtk' : ''
  return coord(k) + ' · ' + (k === pos ? 'Robot' : v ? 'Korban ' + v.id : ({
    '#': 'Tembok',
    'F': 'Api aktif',
    'S': 'Stasiun',
    'E': 'Evakuasi',
    '~': 'Lantai basah'
  })[grid[k]] || 'Lantai') + ('#F'.includes(grid[k]) ? '' : ' · Biaya ' + cost(k) + ' · Bahaya ' + danger[k] + '%' + future)
}

function activate(k) {
  if (ended) return toast('Ulangi simulasi untuk memulai misi baru.')
  let v = victims.find(v => v.k === k && !v.state)
  if (!page) {
    if (v) selectVictim(v.id);
    return
  }
  if ([0, 24].includes(k % 25) || k < 25 || k >= 600 || k === pos || v || 'ES'.includes(grid[k])) return toast('Sel ini dilindungi.')
  return send('edit', {cell:k, symbol:tool})
}

function bigMap() {
  if (!$('mapcard').requestFullscreen) return toast('Layar penuh tidak tersedia.');
  if (document.fullscreenElement) document.exitFullscreen();
  else $('mapcard').requestFullscreen().catch(() => toast('Layar penuh tidak tersedia.'))
}

function changeMethod(m) {
  pauseMission()
  return send('method', {method:m})
}

function layer(n) {
  if (n) {
    heat = !heat
    $('forecastKey').hidden = !heat
  }
  else inspect = !inspect;
  let b = $('mapcard').querySelectorAll('.tool')[n];
  b.classList.toggle('on', n ? heat : inspect);
  draw();
  toast((n ? 'Peta bahaya' : 'Simpul diperiksa') + ((n ? heat : inspect) ? ' aktif' : ' disembunyikan'))
}

function buttons() {
  $('step').disabled = running || !!ended;
  $('progress').style.width = 100*time/settings.time_limit + '%'
  $('play').innerHTML = ended ? ic('reset') + 'Ulang' : ic(running ? 'pause' : 'play') + (running ? 'Jeda' : time ? 'Lanjut' : 'Mulai')
  $('time').textContent = clock(time)
  $('remaining').textContent = 'Sisa ' + clock(remaining)
  $('remaining').className = remaining <= 60 ? 'hot' : 'mint'
  $('status').innerHTML = '<span class="pill"><i class="dot"></i>' + (ended ? 'Selesai' : running ? 'Berjalan' : time ? 'Dijeda' : 'Siap') + '</span>'
}
const stats = a => a.map(([t, n]) => `<div><small>${t}</small><b>${n}</b></div>`).join('')

function refresh() {
  let r = plan?.r
  if (!page) {
    buttons()
    $('position').textContent = coord(pos)
    $('seats').innerHTML = Array.from({length:settings.cargo_capacity}, (_,i) =>
      '<span class="' + (load[i] ? 'occupied' : '') + '">' + ic('person') + (load[i]?.id ?? '–') + '</span>').join('')
    $('unit').innerHTML = [
      ['battery', 'Baterai', Math.round(100 * battery / settings.battery_capacity), 'mint'],
      ['water', 'Tangki air', Math.round(100 * water / settings.water_capacity), 'blue']
    ].map(([i, n, v, c]) => `<div class="between"><span class="row">${ic(i,c)}${n}</span><b class="mono ${c}">${v}%</b></div><div class="meter"><i style="width:${v}%;background:var(--${c})"></i></div>`).join('') + `<div class="mission"><div class="between"><small>${load.length?'Angkut '+load.map(v=>v.id).join(' + '):'Target saat ini'}</small><b class="mint">${plan?.name||'—'}</b></div><div class="stats">${stats([['Selamat',saved()+'<small style="display:inline"> / 8</small>'],['Sel api',fire.length],['Gugur',victims.filter(v=>v.state==='Gugur').length]])}</div></div>`
  }
  if (page === 1) {
    $('progress').style.width = 100*time/settings.time_limit + '%'
    $('undo').disabled = !edits.length || !!ended
    $('redo').disabled = !redos.length || !!ended
    $('cellInfo').textContent = hoverCell == null ? 'Revisi ' + revision + ' · Pilih sel' : desc(hoverCell)
  }
  if (hoverCell != null) showCell(hoverCell)
  $('finish').hidden = !ended
  for (const button of document.querySelectorAll('.seg button')) button.disabled = !!ended
  if (ended) $('finish').innerHTML = '<b>' + ended + '</b><span>' + saved() + ' dari 8 selamat · ' + clock(time) + '</span><small>' + efficiency() + ' · Sisa ' + clock(remaining) + '</small><button onclick="summary()">Lihat statistik</button>'
  $('reason').textContent = plan ? plan.reason : ended || 'Tidak ada rute aman saat ini.'
  $('metrics').innerHTML = stats([
    ['Langkah', r?.n ?? '—'],
    ['Biaya', r?.c ?? '—'],
    ['Simpul', r?.seen.length ?? '—']
  ])
  $('elapsed').textContent = r ? (plan.method !== method ? 'BFS · jalur alternatif' : plan.method + ' · pencarian') + ' · ' + r.ms.toFixed(3) + ' ms' : 'Tidak ada rute aktif'
  $('people').innerHTML = rank().map(v => `<button ${v.state?'disabled':''} class="person ${v===plan?.v?'top':''}" onclick="selectVictim(${v.id})"><span class="row">${ic('person',v===plan?.v?'mint':'gold')}Korban ${v.id}</span>${v.state?`<small>${v.state}</small>`:`<span>${v.h}</span><span>${v.d}</span><b class="${v.p>=65?'hot':v.p>=40?'gold':'blue'}">${v.p.toFixed(1).replace('.',',')}</b>`}</button>`).join('')
  $('efficiency').textContent = efficiency()
  const entries = log.map(([t, s, c]) => `<div class="entry"><i class="dot ${c}"></i><div><time>${t}</time>${s}</div></div>`).join('')
  if ($('feed').innerHTML !== entries) $('feed').innerHTML = entries
  draw()
}

function selectVictim(i) {
  selected = i - 1;
  go(2)
}

let hoverCell = null
const edits = [], redos = []

function rememberEdit({cell, symbol}, mode) {
  if (mode === 'undo') redos.push(edits.pop())
  else if (mode === 'redo') edits.push(redos.pop())
  else {
    const before = /[1-8]/.test(grid[cell]) ? '.' : grid[cell]
    if (symbol === before) return
    edits.push({cell, before, after:symbol})
    redos.length = 0
  }
}

function showCell(k) {
  hoverCell = k
  const tip = $('tip')
  if (page === 1 && k == null) $('cellInfo').textContent = 'Revisi ' + revision + ' · Pilih sel'
  tip.hidden = k == null || !!ended
  if (!tip.hidden) {
    const [x, y] = xy(k)
    tip.textContent = desc(k)
    tip.style.left = Math.max(0, Math.min(100, 4*x + 2)) + '%'
    tip.style.top = (y < 4 ? 4*y + 6 : 4*y - 2) + '%'
    tip.style.transform = 'translate(-' + (4*x+2) + '%, ' + (y < 4 ? 0 : -100) + '%)'
    if (page === 1) $('cellInfo').textContent = desc(k)
  }
  draw()
}

function efficiency() {
  return (time ? num(60 * saved() / time) : '0') + ' selamat/menit'
}

function summary() {
  pauseMission()
  modal('Statistik misi', `<p>${ended || plan?.name || 'Tidak ada rute aktif'}</p>
    <div class="widget">${clock(time)} · Peta ${scene?'dinamis':'acuan'} · Revisi ${revision}
    <div class="stats">${stats([['Selamat',saved()+'/8'],['Langkah',totals.moves],['Biaya',totals.cost],
      ['Isi ulang',totals.refills],['Api padam',totals.extinguished],['Api aktif',fire.length],
      ['Perjalanan',totals.trips],['Jemput ganda',totals.shared],['Sel dibasahi',totals.barriers]])}</div></div>
    <p class="mint">${efficiency()} · Sisa ${clock(remaining)} dari ${clock(settings.time_limit)}</p>
    <p>Langkah dan biaya dihitung dari seluruh perjalanan robot, termasuk saat metode diganti.</p>
    ${plan ? '<h2>Target dan rute saat ini</h2><p>' + plan.reason + ' ' + plan.method + ' merencanakan ' + plan.r.n + ' langkah dengan biaya ' + plan.r.c + '.</p>' : ''}`)
}

document.addEventListener('keydown', event => {
  if (!grid || $('dialog').open || event.repeat || event.altKey ||
      event.target.closest('input, select, textarea')) return
  const key = event.key.toLowerCase()
  if (event.ctrlKey || event.metaKey) {
    if (page !== 1 || !['z','y'].includes(key) || ended) return
    event.preventDefault()
    send('edit', {}, key === 'y' || event.shiftKey ? 'redo' : 'undo')
  } else if (!page && key === ' ' && !event.target.closest('button')) {
    event.preventDefault()
    play()
  } else if (!page && key === 'n' && !running) tick()
})
