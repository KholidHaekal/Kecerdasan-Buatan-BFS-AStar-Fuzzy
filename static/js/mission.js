'use strict';
// Server Python memiliki keadaan misi. Browser hanya mengirim aksi dan menggambar respons.
const {settings, layout, experiments} = JSON.parse(document.getElementById('scenario').textContent)
const blueprint = layout.rows
const linear = ([x, y]) => y * 25 + x
const E = blueprint.join('').indexOf('E')
const stations = Array.from(blueprint.join(''), (c, i) => c === 'S' ? i : -1).filter(i => i >= 0)
const xy = k => [k % 25, Math.floor(k / 25)]
const coord = k => '(' + xy(k).join(', ') + ')'
const dist = (a,b) => Math.abs(a%25 - b%25) + Math.abs(Math.floor(a/25) - Math.floor(b/25))
const near = k => [k-25, k+1, k+25, k-1].filter(j => j >= 0 && j < 625 && dist(k,j) === 1)

let revision, danger, totals, forecast, remaining
let grid, victims, fire, smoke, pos, time, battery, water, load, log, plan, ranked, costs
let running = false, timer, rate = 1, method = 'A*', scene = 0, page = 0
let tool = '#', inspect = false, heat = false, selected = 3, ended = '', results = []
let missionId, pending = Promise.resolve(), stepping = false
const rank = () => ranked.map(id => victims[id-1])
const cost = k => costs[k]
const saved = () => victims.filter(v => v.state === 'Selamat').length

async function post(path, data = {}) {
  let response
  try {
    response = await fetch('/api/' + path, {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data)
    })
  } catch {
    $('connection').textContent = 'Koneksi gagal'
    $('connection').className = 'connection hot'
    throw new Error('Flask tidak dapat dijangkau. Periksa server lalu coba lagi.')
  }
  $('connection').textContent = 'Terhubung'
  $('connection').className = 'connection online'
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Server tidak mengembalikan data simulasi.')
  }
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Permintaan gagal.')
  return result
}

function sync(state) {
  ({revision, danger, totals, forecast, remaining, grid, victims, fire, smoke, pos, time, battery, water, log, plan,
    ranked, costs, method, ended} = state)
  load = state.cargo.map(id => victims[id-1])
  if (plan?.victim) plan.v = victims[plan.victim - 1]
  if (ended) pauseMission()
}

// Serialisasi mencegah balapan antara tombol jeda, langkah, sunting dan ulang.
function send(action, args = {}, historyMode = 'add') {
  pending = pending.then(async () => {
    const start = action === 'reset'
    if (action === 'edit' && historyMode === 'add' && args.symbol === grid[args.cell]) return false
    if (action === 'edit' && historyMode !== 'add') {
      const source = historyMode === 'undo' ? edits : redos
      const last = source.at(-1)
      if (!last) return false
      args = {cell:last.cell, symbol:historyMode === 'undo' ? last.before : last.after}
    }
    const response = start ? await post('missions', args) :
      await post('missions/' + missionId, {action, ...args})
    if (!Array.isArray(response.state.cargo)) {
      throw new Error('Server versi lama. Jalankan ulang FireMind untuk memuat tahap 7.')
    }
    if (start) {
      missionId = response.id
      cursor = E
    }
    if (start || action === 'step') {
      edits.length = redos.length = 0
      animateStep(start ? null : pos, response.state)
    }
    if (action === 'edit') rememberEdit(args, historyMode)
    sync(response.state)
    if (action === 'inputs' || action === 'restore') page = 0
    if (['edit','step'].includes(action) && page < 2) refresh()
    else render()
    return true
  }).catch(error => {
    pauseMission()
    toast(error.message)
    if (!missionId) $('main').innerHTML = '<button onclick="reset()">Coba lagi</button>'
    return false
  })
  return pending
}

function reset() {
  pauseMission()
  return send('reset', {method, dynamic: scene === 1})
}

function pauseMission() {
  clearInterval(timer)
  running = false
  if ($('play') && grid) buttons()
}

function play() {
  if (ended) return reset()
  if (running) return pauseMission()
  running = true
  timer = setInterval(tick, 1000 / rate)
  buttons()
}

async function tick() {
  if (ended || stepping) return
  stepping = true
  try { await send('step') } finally { stepping = false }
}
