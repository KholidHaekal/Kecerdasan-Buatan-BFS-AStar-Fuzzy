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

let grid, victims, fire, smoke, pos, time, battery, water, load, log, plan, ranked, costs
let running = false, timer, rate = 1, method = 'A*', scene = 0, page = 0
let tool = '#', inspect = false, heat = false, selected = 3, ended = '', results = []
let missionId, pending = Promise.resolve(), stepping = false
const rank = () => ranked.map(id => victims[id-1])
const cost = k => costs[k]
const saved = () => victims.filter(v => v.state === 'Selamat').length

async function post(path, data = {}) {
  const response = await fetch('/api/' + path, {
    method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data)
  })
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Server tidak mengembalikan data simulasi.')
  }
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Permintaan gagal.')
  return result
}

function sync(state) {
  ({grid, victims, fire, smoke, pos, time, battery, water, log, plan,
    ranked, costs, method, ended} = state)
  load = state.cargo ? victims[state.cargo - 1] : null
  if (plan?.victim) plan.v = victims[plan.victim - 1]
  if (ended) pauseMission()
}

// Serialisasi mencegah balapan antara tombol jeda, langkah, sunting dan ulang.
function send(action, args = {}) {
  pending = pending.then(async () => {
    const start = action === 'reset'
    const response = start ? await post('missions', args) :
      await post('missions/' + missionId, {action, ...args})
    if (start) {
      missionId = response.id
      results = []
    }
    sync(response.state)
    if (action === 'inputs' || action === 'restore') page = 0
    if (action === 'step' && page < 2) refresh()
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
  if ($('play')) buttons()
}

function play() {
  if (ended) return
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
