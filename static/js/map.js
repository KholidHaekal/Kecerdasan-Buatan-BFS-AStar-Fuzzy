'use strict';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const backdrop = document.createElement('canvas')
backdrop.width = backdrop.height = 1250
let terrainKey, motion, frame, lastFrame = 0

function animateStep(from, state) {
  const spray = from == null ? null : state.grid.findIndex((s,k) => s === '~' && grid[k] !== '~')
  motion = from == null ? null : {from, spray, start:performance.now(), duration:Math.min(460, 950/rate)}
}

function draw() {
  if (!frame && $('map')) frame = requestAnimationFrame(paint)
}

function paint(now) {
  frame = null
  const elapsed = motion ? (now - motion.start) / motion.duration : 1
  const t = reducedMotion.matches ? 1 : Math.min(1, Math.max(0, elapsed))
  const live = !reducedMotion.matches && !ended && (running || t < 1)
  const phase = live ? now / 1000 : 0
  if (live && $('map')) {
    draw()
    if (now - lastFrame < 30) return
  }
  lastFrame = now
  if (!$('map')) return
  let ctx = $('map').getContext('2d'),
    C = k => [k % 25 * 50 + 25, Math.floor(k / 25) * 50 + 25]

  function box(x, y, w, h, c, r = 0) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill()
  }

  function dot(x, y, r, c) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill()
  }

  function glow(x, y, r, c) {
    let a = ctx.createRadialGradient(x, y, 0, x, y, r);
    a.addColorStop(0, c);
    a.addColorStop(1, 'transparent');
    dot(x, y, r, a)
  }

  function label(x, y, s, c, size = 24) {
    ctx.fillStyle = c;
    ctx.font = 'bold ' + size + 'px Segoe UI,Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y)
  }

  function line(a, b, c, w) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.stroke()
  }
  // Simpan medan statis hingga server mengirim revisi baru atau lapisan berganti.
  const key = [missionId, revision, heat].join('/')
  if (key !== terrainKey) {
    const front = ctx
    ctx = backdrop.getContext('2d')
    box(0, 0, 1250, 1250, '#101c2b')
    grid.forEach((s, k) => {
      let [x, y] = C(k), wall = s === '#'
      box(x - 24, y - 24, 48, 48, wall ? '#536987' : s === '~' ? '#154772' : smoke[k] === 2 ? '#503533' : smoke[k] ? '#39323a' : '#192c41', wall ? 4 : 1)
      if (wall) {
        box(x - 24, y - 24, 48, 5, '#879cb3', 2);
        box(x - 24, y - 19, 4, 35, '#657e99')
        if (grid[k+25] !== '#') box(x-24, y+24, 48, 11, '#060c175e')
        box(x - 23, y + 15, 46, 8, '#2b3748');
        if (k % 4 === 0) {
          dot(x - 14, y - 9, 2, '#293749');
          dot(x + 14, y + 6, 2, '#293749')
        }
      }
      if (s === '~')
        for (let dy of [-7, 6]) line([x - 11, y + dy], [x + 11, y + dy], '#4682ad', 3)
      if (!wall && heat) {
        const d = danger[k]
        box(x - 24, y - 24, 48, 48, 'rgba(248,79,38,' + d / 125 + ')')
      }
    })
    for (const k of fire) {
      const [x,y] = C(k)
      glow(x, y, 117, '#ff4a17c0')
    }
    terrainKey = key
    ctx = front
  }
  ctx.drawImage(backdrop, 0, 0)
  if (heat) forecast.forEach((seconds, k) => {
    if (!seconds || seconds > 3 * settings.fire_interval) return
    const [x,y] = C(k)
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(Math.PI / 4)
    ctx.strokeStyle = seconds <= settings.fire_interval ? '#fff4b6' : '#ffab6c'
    ctx.lineWidth = 4
    ctx.strokeRect(-11,-11,22,22)
    ctx.restore()
  })
  if (plan?.spray != null) {
    const [x,y] = C(plan.spray)
    ctx.strokeStyle = '#72d9ff'
    ctx.lineWidth = 5
    ctx.strokeRect(x - 24,y - 24,48,48)
  }
  if (inspect)
    for (let k of plan?.r.seen || []) {
      let [x, y] = C(k);
      box(x - 21, y - 21, 42, 42, '#50aaff45', 5);
      dot(x, y, 4, '#79baff')
    }
  let path = plan?.r.path || []
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round'
  if (path.length) {
    ctx.beginPath();
    path.forEach((k, i) => i ? ctx.lineTo(...C(k)) : ctx.moveTo(...C(k)));
    ctx.strokeStyle = '#0d514d';
    ctx.lineWidth = 16;
    ctx.stroke();
    ctx.lineDashOffset = -phase * 48
    ctx.setLineDash([20, 13]);
    ctx.strokeStyle = '#5dffcf';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.setLineDash([])
  }
  for (let k of [E, ...stations]) {
    let [x, y] = C(k), c = k === E ? '#4be6b0' : '#68bfff';
    glow(x, y, 70, c + '50');
    box(x - 23, y - 23, 46, 46, c, 10);
    box(x - 20, y - 20, 40, 40, '#122538', 8)
    if (k === E) {
      box(x - 13, y - 4, 26, 8, c);
      box(x - 4, y - 13, 8, 26, c)
    } else {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = c;
      ctx.fill(new Path2D('M0 -16 Q-23 12 0 15 Q23 12 0 -16'));
      ctx.restore()
    }
  }
  for (let k of fire) {
    let [x, y] = C(k);
    const flicker = Math.sin(k + phase*11)
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1 - flicker*.06, 1 + flicker*.12)
    ctx.rotate(.09 * flicker)
    ctx.fillStyle = '#ff5423';
    ctx.fill(new Path2D('M-6 -36 C0 -12 -30 -13 -25 11 C-21 37 22 38 26 9 Q30 -8 13 -23 Q14 -10 8 -8 Q13 -25 -6 -36'));
    ctx.fillStyle = '#ffcc54';
    ctx.fill(new Path2D('M0 -13 C-1 0 -18 5 -12 18 C-7 29 11 28 14 16 Q17 5 0 -13'));
    dot(0, 17, 7, '#fff4ac')
    if (fire.length < 65) {
      for (let j = 0; j < 5; j++) {
        const a = (k*.49 + j*.2 + phase*1.1) % 1
        ctx.globalAlpha = 1-a
        dot(20*Math.cos(j*11 + k + a), -18-a*59, 4-a*2, '#ffcb58')
      }
    }
    ctx.restore()
  }
  for (let v of victims)
    if (!v.state) {
      let [x, y] = C(v.k), active = v === plan?.v, c = active ? '#70ffce' : '#ffca72'
      glow(x, y, 55, active ? '#32edb478' : '#ffbb4033');
      if (active) {
        dot(x, y, 41 + 5*Math.sin(phase*5), '#4dffb941')
        dot(x, y, 35, c);
        dot(x, y, 32, '#1b423d')
      }
      dot(x, y, 23, c);
      dot(x, y, 20, active ? '#144138' : '#463527');
      dot(x, y - 7, 6.5, c);
      box(x - 11, y + 2, 22, 11, c, 5);
      dot(x + 20, y - 19, 16, '#0b1320')
      label(x + 20, y - 19, v.id, c, 27)
    }
  let [x, y] = C(pos);
  if (t < 1 && motion) {
    const [x0,y0] = C(motion.from)
    const ease = t*t*(3-2*t)
    x = x0 + (x-x0)*ease
    y = y0 + (y-y0)*ease
    if (motion.spray >= 0) {
      const [a,b] = C(motion.spray)
      line([x,y], [a,b], '#68deff', 9)
      for (let j=0; j<12; j++) {
        dot(a + t*41*Math.cos(j*2), b + t*41*Math.sin(j*2), 5*(1-t), '#acf4ff')
      }
    }
  }
  glow(x, y, 74, '#ff782a90');
  ctx.save();
  ctx.translate(x, y)
  ctx.scale(1.17,1.17)
  const next = t < 1 && motion.from !== pos ? pos - motion.from : path[1] - pos
  const heading = ({1:1,25:2,'-1':3})[next] || 0
  if (!load.length) ctx.rotate(heading*Math.PI/2)
  for (let dx of [-27, 14]) {
    box(dx, -24, 13, 48, '#090f15', 4);
    for (let i = -19; i < 22; i += 8) box(dx + 1, i, 11, 4, '#748294', 1)
  }
  box(-17, -25, 34, 50, '#ff762d', 7);
  box(-13, -19, 26, 16, '#222b36', 5);
  box(-9, -15, 18, 6, '#a6f8ff', 2);
  dot(0, 9, 10, '#572c1e');
  dot(0, 9, 7, '#ffbf67');
  if (load.length) {
    box(-18, 0, 36, 21, '#ffd18a', 6)
    label(0, 11, load.map(v => v.id).join('+'), '#131a22', 17)
  }
  ctx.restore()
  const focus = hoverCell ?? (document.activeElement === $('map') ? cursor : null)
  if (focus != null) {
    const [a,b] = C(focus)
    ctx.strokeStyle = page ? '#ff914d' : '#c3eeff'
    ctx.lineWidth = 4
    ctx.strokeRect(a - 22, b - 22, 44, 44)
  }
}
