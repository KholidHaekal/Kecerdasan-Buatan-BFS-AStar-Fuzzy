'use strict';

function draw() {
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
  box(0, 0, 1250, 1250, '#111d2a')
  grid.forEach((s, k) => {
    let [x, y] = C(k), wall = s === '#'
    box(x - 24, y - 24, 48, 48, wall ? '#48576b' : s === '~' ? '#1b4361' : smoke[k] === 2 ? '#503533' : smoke[k] ? '#39323a' : '#1b2838', wall ? 4 : 1)
    if (wall) {
      box(x - 23, y - 23, 46, 5, '#67798b', 2);
      box(x - 23, y + 15, 46, 8, '#2b3748');
      if (k % 4 === 0) {
        dot(x - 14, y - 9, 2, '#293749');
        dot(x + 14, y + 6, 2, '#293749')
      }
    }
    if (s === '~')
      for (let dy of [-7, 6]) line([x - 11, y + dy], [x + 11, y + dy], '#4682ad', 3)
    if (!wall && heat) {
      let d = Math.min(...fire.map(j => dist(k, j)));
      box(x - 24, y - 24, 48, 48, 'rgba(248,79,38,' + Math.max(0, .64 - .105 * d) + ')')
    }
  })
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
    ctx.setLineDash([18, 14]);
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
    glow(x, y, 99, '#ff4613dc');
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#ff552b';
    ctx.fill(new Path2D('M-6 -36 C0 -12 -30 -13 -25 11 C-21 37 22 38 26 9 Q30 -8 13 -23 Q14 -10 8 -8 Q13 -25 -6 -36'));
    ctx.fillStyle = '#ffcc54';
    ctx.fill(new Path2D('M0 -13 C-1 0 -18 5 -12 18 C-7 29 11 28 14 16 Q17 5 0 -13'));
    dot(-23, -22, 3, '#ffb441');
    dot(18, -32, 2, '#ffd79b');
    ctx.restore()
  }
  for (let v of victims)
    if (!v.state) {
      let [x, y] = C(v.k), active = v === plan?.v, c = active ? '#70ffce' : '#ffca72'
      glow(x, y, 55, active ? '#32edb478' : '#ffbb4033');
      if (active) {
        dot(x, y, 35, c);
        dot(x, y, 32, '#1b423d')
      }
      dot(x, y, 23, c);
      dot(x, y, 20, active ? '#144138' : '#463527');
      dot(x, y - 7, 6.5, c);
      box(x - 11, y + 2, 22, 11, c, 5);
      dot(x + 20, y - 19, 14, '#111923');
      label(x + 20, y - 19, v.id, c, 22)
    }
  let [x, y] = C(pos);
  glow(x, y, 65, '#fe783c60');
  ctx.save();
  ctx.translate(x, y)
  for (let dx of [-27, 14]) {
    box(dx, -24, 13, 48, '#090f15', 4);
    for (let i = -19; i < 22; i += 8) box(dx + 1, i, 11, 4, '#748294', 1)
  }
  box(-17, -25, 34, 50, '#ff762d', 7);
  box(-13, -19, 26, 16, '#222b36', 5);
  box(-9, -15, 18, 6, '#a6f8ff', 2);
  dot(0, 9, 10, '#572c1e');
  dot(0, 9, 7, '#ffbf67');
  if (load) label(0, 8, load.id, '#131a22', 16);
  ctx.restore()
  if (document.activeElement === $('map')) {
    let [a, b] = C(cursor);
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 4;
    ctx.strokeRect(a - 22, b - 22, 44, 44)
  }
  if (ended) {
    box(45, 542, 1160, 166, '#09131af5', 22);
    label(625, 592, ended, '#fff', 35);
    label(625, 652, saved() + ' dari 8 korban selamat · ' + clock(time), '#72e9c7', 30)
  }
}
