'use strict';
const tabs = ['Simulasi', 'Editor peta', 'Lab algoritma', 'Eksperimen']

function go(p) {
  pauseMission();
  page = p;
  render()
}

function render() {
  $('nav').innerHTML = tabs.map((t, i) => `<button class="${page===i?'on':''}" ${page===i?'aria-current="page"':''} onclick="go(${i})">${ic(['grid','edit','lab','chart'][i])}${t}</button>`).join('')
  $('main').innerHTML = `<div class="between pagehead"><div class="row"><h1>${['Simulasi evakuasi','Editor peta','Laboratorium algoritma','Eksperimen pencarian'][page]}</h1><span id="status"></span></div><div class="row">${page<2?`<select aria-label="Skenario" onchange="scene=+this.value;reset()"><option value="0">Gedung A · Acuan</option><option value="1" ${scene?'selected':''}>Gedung A · Dinamis</option></select><button onclick="reset()">${ic('reset')} Ulang</button>`:`<button onclick="go(0)">${ic('map')} Kembali ke simulasi</button>`}</div></div><div id="body"></div>`
  if (page === 2) return lab()
  if (page === 3) return experiment()
  $('body').innerHTML = `<div class="board ${page?'editor':''}">
 <div class="stack left">
 ${page?`<section class="card pad">${title('edit','Alat penyunting')}<div class="toolset">${[['#','wall','Tembok'],['F','flame','Api'],['~','water','Lantai basah'],['.','grid','Lantai biasa']].map(([s,i,n])=>`<button class="${s===tool?'on':''}" onclick="tool='${s}';render()">${ic(i)}${n}</button>`).join('')}</div><p class="copy">Pilih alat, lalu tekan sel di peta. Lantai biasa menghapus rintangan. Korban, robot, tepi, dan stasiun dilindungi.</p><button style="width:100%;margin-top:14px" class="primary" onclick="go(0)">Gunakan peta</button><p class="hint">Perubahan berlaku sampai simulasi diulang.</p></section>`:`<section class="card"><div class="between cardhead">${title('robot','Unit robot')}<span class="tag mono">FM-01</span></div><div class="robotart">${art}</div><div id="unit" class="pad"></div></section>`}
 <section class="card events"><div class="between cardhead">${title('activity','Log aktivitas')}<span class="mint">${ic('activity')}</span></div><div id="feed" class="feed"></div></section></div>
 <section class="card mapcard" id="mapcard">
 <div class="between cardhead"><div class="title">${title('map','Peta misi')} <small class="mono">25 × 25</small></div><div class="row">${iconBtn('eye','Tampilkan simpul yang diperiksa','layer(0)',inspect)}${iconBtn('layers','Tampilkan tingkat bahaya','layer(1)',heat)}${iconBtn('expand','Perbesar peta','bigMap()')}</div></div>
 <div class="mapZone"><canvas id="map" width="1250" height="1250" tabindex="0" aria-label="Peta 25 kali 25. Gunakan tombol panah dan Enter untuk memilih sel."></canvas></div>
 <div class="legend">${[['robot','Robot','hot'],['person','Korban','gold'],['flame','Api','hot'],['water','Isi ulang','blue'],['cross','Evakuasi','mint'],['route','Rute','mint']].map(([i,t,c])=>`<span>${ic(i,c)}${t}</span>`).join('')}</div>
 <div class="between controls">${page?'<span id="cellInfo" class="mono">Pilih sel untuk menyunting</span>':`<div class="timer">${ic('clock','muted')}<span id="time"></span><small>/ ${clock(settings.time_limit)}</small></div><div class="row"><select aria-label="Kecepatan simulasi" onchange="rate=+this.value;if(running){pauseMission();play()}">${[.5,1,2,4,8].map(n=>`<option ${n===rate?'selected':''} value="${n}">${n}×</option>`).join('')}</select><button id="step" title="Satu langkah" aria-label="Satu langkah" onclick="tick()">${ic('step')}</button><button class="primary" id="play" onclick="play()"></button></div>`}</div></section>
 <div class="stack">
 <section class="card pad"><div class="between">${title('route','Pencarian rute')}<span class="mint">${ic('route')}</span></div>
 <div class="seg">${['BFS','A*'].map(m=>`<button class="${method===m?'on':''}" aria-pressed="${method===m}" onclick="changeMethod('${m}')">${m==='BFS'?m:'A* (A-Star)'}</button>`).join('')}</div>
 <div class="hint">${method==='BFS'?'Meminimalkan jumlah langkah.':'Meminimalkan total biaya medan.'}</div><div class="stats" id="metrics"></div></section>
 <section class="card ranking"><div class="between cardhead">${title('users','Prioritas korban')}<button class="textbtn" onclick="go(2)">Fuzzy ↗</button></div>
 <div class="between listhead"><span>Korban</span><span>Skor prioritas</span></div><div class="people" id="people"></div><p class="hint">Pilih korban untuk mengatur kesehatan dan tingkat bahaya.</p></section>
 </div></div>`
  let m = $('map');
  m.onclick = e => activate(cell(e));
  m.onpointermove = e => {
    let k = cell(e);
    m.title = desc(k);
    if (page) $('cellInfo').textContent = m.title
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
      draw()
    }
    if (e.key === 'Enter') activate(cursor)
  }
  m.onfocus = m.onblur = () => requestAnimationFrame(draw);
  refresh()
}
let cursor = E

function cell(e) {
  let b = $('map').getBoundingClientRect();
  return Math.floor((e.clientX - b.left) * 25 / b.width) + 25 * Math.floor((e.clientY - b.top) * 25 / b.height)
}

function desc(k) {
  return coord(k) + ' · ' + (k === pos ? 'Robot' : ({
    '#': 'Tembok',
    'F': 'Api aktif',
    'S': 'Stasiun',
    'E': 'Evakuasi',
    '~': 'Lantai basah'
  })[grid[k]] || 'Lantai') + ('#F'.includes(grid[k]) ? '' : ' · Biaya ' + cost(k))
}

function activate(k) {
  if (ended) return toast('Ulangi simulasi untuk memulai misi baru.')
  let v = victims.find(v => v.k === k && !v.state)
  if (!page) {
    if (v) selectVictim(v.id);
    else toast(desc(k));
    return
  }
  if ([0, 24].includes(k % 25) || k < 25 || k >= 600 || k === pos || v || 'ES'.includes(grid[k])) return toast('Sel ini dilindungi.')
  grid[k] = tool;
  revision++;
  plan = decide();
  record('Peta diubah di ' + coord(k), 'blue');
  refresh();
  $('cellInfo').textContent = desc(k)
}

function bigMap() {
  if (!$('mapcard').requestFullscreen) return toast('Layar penuh tidak tersedia.');
  if (document.fullscreenElement) document.exitFullscreen();
  else $('mapcard').requestFullscreen().catch(() => toast('Layar penuh tidak tersedia.'))
}

function changeMethod(m) {
  method = m;
  plan = ended ? null : decide();
  record('Metode rute · ' + m, 'blue');
  render()
}

function layer(n) {
  if (n) heat = !heat;
  else inspect = !inspect;
  let b = $('mapcard').querySelectorAll('.tool')[n];
  b.classList.toggle('on', n ? heat : inspect);
  draw();
  toast((n ? 'Peta bahaya' : 'Simpul diperiksa') + ((n ? heat : inspect) ? ' aktif' : ' disembunyikan'))
}

function buttons() {
  $('step').disabled = running || !!ended;
  $('play').disabled = !!ended;
  $('play').innerHTML = ic(running ? 'pause' : 'play') + (running ? 'Jeda' : 'Mulai')
  $('time').textContent = clock(time)
  $('status').innerHTML = '<span class="pill"><i class="dot"></i>' + (ended ? 'Selesai' : running ? 'Berjalan' : time ? 'Dijeda' : 'Siap') + '</span>'
}
const stats = a => a.map(([t, n]) => `<div><small>${t}</small><b>${n}</b></div>`).join('')

function refresh() {
  let r = plan?.r
  if (!page) {
    buttons()
    $('unit').innerHTML = [
      ['battery', 'Baterai', Math.round(100 * battery / settings.battery_capacity), 'mint'],
      ['water', 'Tangki air', Math.round(100 * water / settings.water_capacity), 'blue']
    ].map(([i, n, v, c]) => `<div class="between"><span class="row">${ic(i,c)}${n}</span><b class="mono ${c}">${v}%</b></div><div class="meter"><i style="width:${v}%;background:var(--${c})"></i></div>`).join('') + `<div class="mission"><div class="between"><small>Target saat ini</small><b class="mint">${plan?.name||'—'}</b></div><div class="stats">${stats([['Selamat',saved()+'<small style="display:inline"> / 8</small>'],['Sel api',fire.length],['Gugur',victims.filter(v=>v.state==='Gugur').length]])}</div></div>`
  }
  $('metrics').innerHTML = stats([
    ['Langkah', r?.n ?? '—'],
    ['Biaya', r?.c ?? '—'],
    ['Simpul', r?.seen.length ?? '—']
  ])
  $('people').innerHTML = rank().map(v => `<button ${v.state?'disabled':''} class="person ${v===plan?.v?'top':''}" onclick="selectVictim(${v.id})"><span class="row">${ic('person',v===plan?.v?'mint':'gold')}Korban ${v.id}</span>${v.state?`<small>${v.state}</small>`:`<span class="meter"><i style="width:${v.p}%;background:${v.p>=65?'#ff8154':v.p>=40?'#ffbf60':'#72a8db'}"></i></span><b>${v.p.toFixed(1).replace('.',',')}</b>`}</button>`).join('')
  $('feed').innerHTML = log.map(([t, s, c]) => `<div class="entry"><i class="dot ${c}"></i><div><time>${t}</time>${s}</div></div>`).join('')
  draw()
}

function selectVictim(i) {
  selected = i - 1;
  go(2)
}
