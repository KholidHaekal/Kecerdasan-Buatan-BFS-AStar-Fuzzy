// Logika pratinjau lokal sampai mesin simulasi Python terhubung.
'use strict';
const scenario = JSON.parse(document.getElementById('scenario').textContent)
const {
  settings,
  layout,
  experiments
} = scenario
const {
  costs,
  health: base,
  water_per_action: spray
} = settings
const blueprint = layout.rows
const linear = ([x, y]) => y * 25 + x
const E = blueprint.join('').indexOf('E')
const stations = Array.from(blueprint.join(''), (c, i) => c === 'S' ? i : -1).filter(i => i >= 0)
const xy = k => [k % 25, Math.floor(k / 25)],
  coord = k => '(' + xy(k).join(', ') + ')',
  dist = (a, b) => Math.abs(a % 25 - b % 25) + Math.abs(Math.floor(a / 25) - Math.floor(b / 25)),
  near = k => [k - 25, k + 1, k + 25, k - 1].filter(j => j >= 0 && j < 625 && dist(k, j) === 1)
let grid, victims, fire, smoke, pos, time, battery, water, load, log, plan, running = false,
  timer, rate = 1,
  method = 'A*',
  scene = 0,
  page = 0,
  tool = '#',
  inspect = false,
  heat = false,
  selected = 3,
  ended = '',
  results = [],
  revision = 0
const clamp = x => Math.max(0, Math.min(1, x)),
  mu = x => [clamp((50 - x) / 30), clamp(1 - Math.abs(x - 50) / 30), clamp((x - 50) / 30)],
  rules = [
    [2, 2, 2],
    [1, 1, 2],
    [0, 1, 2]
  ]

function fuzzy(h, d) {
  const a = mu(h),
    b = mu(d),
    f = [0, 0, 0];
  rules.forEach((row, i) => row.forEach((v, j) => f[v] = Math.max(f[v], Math.min(a[i], b[j]))))
  let mass = 0,
    sum = 0
  for (let x = 0; x <= 1000; x++) {
    let r = Math.max(...mu(x / 10).map((u, i) => Math.min(u, f[i]))) * (x === 0 || x === 1000 ? 0.5 : 1);
    mass += r;
    sum += r * x / 10
  }
  return {
    score: sum / mass,
    f
  }
}
const flames = () => grid.flatMap((c, k) => c === 'F' ? [k] : [])

function update() {
  fire = flames();
  smoke = Array(625).fill(0)
  for (const k of fire)
    for (const j of near(k))
      if (grid[j] !== '#') {
        smoke[j] = 2;
        for (const l of near(j))
          if (grid[l] !== '#' && !smoke[l]) smoke[l] = 1
      }
  for (let v of victims) {
    v.d = v.manual ?? Math.min(100, Math.max(0, 100 - 20 * Math.min(...fire.map(k => dist(k, v.k)))) + 15 * smoke[v.k]);
    v.p = fuzzy(v.h, v.d).score
  }
}
const cost = k => Math.max(grid[k] === '~' ? costs.wet : costs.floor, smoke[k] === 2 ? Math.max(costs.heavy_smoke, costs.near_fire) : smoke[k] ? costs.light_smoke : 0)

function search(s, t, alg = method) {
  let start = performance.now(),
    queue = [
      [s, 0, 0]
    ],
    g = new Map([
      [s, 0]
    ]),
    parent = [],
    seen = [],
    path = []
  while (queue.length) {
    if (alg === 'A*') queue.sort((a, b) => a[2] - b[2])
    let [u, w] = queue.shift();
    if (w !== g.get(u)) continue;
    seen.push(u)
    if (u === t) {
      for (let k = t; k !== undefined; k = parent[k]) path.unshift(k);
      break
    }
    for (let k of near(u)) {
      if ('#F'.includes(grid[k])) continue
      let val = w + (alg === 'A*' ? cost(k) : 1)
      if (val < (g.get(k) ?? Infinity)) {
        g.set(k, val);
        parent[k] = u;
        queue.push([k, val, val + dist(k, t) * Math.min(costs.floor, costs.wet)])
      }
    }
  }
  return {
    path,
    seen,
    n: path.length - 1,
    c: path.length ? path.slice(1).reduce((a, k) => a + cost(k), 0) : Infinity,
    ms: performance.now() - start
  }
}
const choose = (s, list) => list.map(k => search(s, k)).filter(r => r.n >= 0).sort((a, b) => a.n - b.n)[0]

function rank() {
  return victims.slice().sort((a, b) => Number(!!a.state) - Number(!!b.state) || b.p - a.p || a.route.c - b.route.c || a.id - b.id)
}

function decide() {
  update()
  for (let v of victims) v.route = search(pos, v.k)
  let tasks = []
  if (load) {
    let r = search(pos, E);
    if (r.n >= 0) tasks.push({
      name: 'Zona evakuasi',
      r,
      type: 'drop',
      need: r.n
    })
  } else
    for (let v of rank().filter(v => !v.state && v.route.n >= 0)) {
      let back = search(v.k, E),
        reserve = choose(E, stations)
      if (back.n >= 0 && reserve) tasks.push({
        name: 'Korban ' + v.id,
        r: v.route,
        v,
        type: 'pick',
        need: v.route.n + back.n + reserve.n
      })
    }
  const fires = tasks.length && tasks.some(t => t.need <= settings.battery_capacity) ? [] : fire.flatMap(k => near(k).filter(j => !'F#'.includes(grid[j])).map(j => ({
    name: 'Api ' + coord(k),
    k,
    r: search(pos, j),
    type: 'fire',
    reserve: choose(j, stations)
  }))).filter(t => t.r.n >= 0 && t.reserve).sort((a, b) => a.r.c - b.r.c)
  for (let t of fires) {
    t.need = t.r.n + t.reserve.n;
    tasks.push(t)
  }
  let refill = choose(pos, stations)
  for (let task of tasks) {
    if (task.need > settings.battery_capacity) continue
    if (task.need <= battery && (task.type !== 'fire' || water >= spray)) return task
    if (refill && refill.n <= battery && (battery < settings.battery_capacity || water < spray)) return {
      name: 'Stasiun isi ulang',
      r: refill,
      type: 'refill'
    }
  }
  return null
}

function record(t, c = 'mint') {
  log.unshift([clock(time), t, c]);
  log.length = Math.min(40, log.length)
}

function reset() {
  pauseMission();
  grid = blueprint.join('').split('');
  if (scene) grid[linear(layout.dynamic_opening)] = '.'
  victims = base.map((h, i) => ({
    id: i + 1,
    h,
    k: grid.indexOf(String(i + 1)),
    state: ''
  }));
  pos = E;
  time = 0;
  load = null;
  ended = '';
  log = [];
  battery = settings.battery_capacity;
  water = settings.water_capacity;
  revision++;
  results = []
  plan = decide();
  record('Peta ' + (scene ? 'dinamis' : 'acuan') + ' dimuat.', 'blue');
  if (plan) {
    record('Target awal · ' + plan.name, 'hot');
    record('Rute ' + method + ' siap · ' + plan.r.n + ' langkah.');
  } else {
    record('Tidak ada rute yang layak. Periksa kapasitas baterai dan akses.', 'hot');
  }
  render()
}

function pauseMission() {
  clearInterval(timer);
  running = false;
  if ($('play')) buttons()
}

function play() {
  if (ended) return;
  if (running) pauseMission();
  else {
    running = true;
    timer = setInterval(tick, 1000 / rate);
    buttons()
  }
}

function tick() {
  if (ended) return
  time++
  if (time % settings.fire_interval === 0) {
    let spread = new Set(fire.flatMap(near).filter(k => !('#~ESF'.includes(grid[k]))))
    for (let j of spread) grid[j] = 'F'
    if (spread.size) {
      revision++;
      record('Api menyebar ke ' + spread.size + ' sel.', 'hot')
    }
    update()
    for (let v of victims)
      if (!v.state) {
        if (v.original != null) v.original = Math.max(1, v.original - [0, 2, 5][smoke[v.k]]);
        v.h = Math.max(0, v.h - [0, 2, 5][smoke[v.k]]);
        if (grid[v.k] === 'F' || !v.h) {
          v.state = 'Gugur';
          record('Korban ' + v.id + ' gugur.', 'hot')
        }
      }
  }
  const prev = plan?.name
  plan = decide()
  if (grid[pos] === 'F') ended = 'Robot terkena api'
  else if (!plan) ended = 'Tidak ada aksi yang layak'
  else if (plan.r.n) {
    pos = plan.r.path[1];
    battery--
  } else if (plan.type === 'pick') {
    load = plan.v;
    load.state = 'Diangkut';
    record('Korban ' + load.id + ' dijemput.')
  } else if (plan.type === 'drop') {
    load.state = 'Selamat';
    record('Korban ' + load.id + ' selamat.');
    load = null
  } else if (plan.type === 'refill') {
    water = settings.water_capacity;
    battery = settings.battery_capacity;
    record('Air dan baterai terisi penuh.', 'blue')
  } else {
    grid[plan.k] = '~';
    revision++;
    water -= spray;
    record('Api dipadamkan.', 'blue')
  }
  plan = decide()
  if (!fire.length && victims.every(v => v.state && v !== load)) ended = 'Semua target ditangani'
  if (time >= settings.time_limit && !ended) ended = 'Batas waktu tercapai'
  if (ended) {
    pauseMission();
    let n = saved();
    ended = (n === 8 && !fire.length ? 'Berhasil' : n ? 'Berhasil sebagian' : 'Gagal') + ' · ' + ended;
    record(ended, 'hot');
    plan = null
  } else if (plan && prev !== plan.name) record('Target baru · ' + plan.name, 'gold')
  refresh()
}

function saved() {
  return victims.filter(v => v.state === 'Selamat').length
}
