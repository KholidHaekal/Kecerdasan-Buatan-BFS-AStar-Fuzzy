'use strict';
const $ = id => document.getElementById(id),
  paths = {
    grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    edit: 'M4 20l4-1L21 6l-3-3L5 16zM14 7l3 3M12 20h9',
    lab: 'M9 3h6M10 3v7L4 20q0 1 2 1h12q2 0 2-1l-6-10V3M8 14h8',
    chart: 'M4 3v17h17M9 16v-5m5 5V6m5 10V9',
    help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 1-1 2m0 3h.01',
    robot: 'M5 7h14q2 0 2 2v9H3V9q0-2 2-2M12 7V3H9M8 12v2m8-2v2M1 11v4m22-4v4',
    map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15',
    route: 'M6 9a3 3 0 1 1 0-6 3 3 0 0 1 0 6ZM18 21a3 3 0 1 1 0-6 3 3 0 0 1 0 6ZM9 6h8a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h8',
    users: 'M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4q6 4 0 7m1 3q4 1 4 6',
    person: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 21v-2a7 6 0 1 1 14 0v2Z',
    water: 'M12 2Q5 11 5 15a7 7 0 0 0 14 0q0-4-7-13Z',
    battery: 'M2 6h17v12H2zM22 10v4M6 10v4m4-4v4m4-4v4',
    activity: 'M2 12h5l3-9 4 18 3-9h5',
    layers: 'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
    clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
    play: 'M6 3v18l14-9z',
    pause: 'M8 5v14M16 5v14',
    step: 'M5 5l10 7-10 7zM19 5v14',
    redo: 'M21 4v6h-6M21 10a9 9 0 1 0-1 7',
    reset: 'M3 4v6h6M3 10a9 9 0 1 1 1 7',
    flame: 'M12 2C13 8 4 10 5 16a7 7 0 0 0 14-1q0-4-3-7l-2 3q2-5-2-9Z',
    cross: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
    close: 'M6 6l12 12M18 6L6 18',
    download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
    expand: 'M3 9V3h6M15 3h6v6M3 15v6h6M15 21h6v-6',
    wall: 'M2 5h20v14H2zM2 12h20M12 5v7m-5 0v7m10-7v7',
    eye: 'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0'
  }
const ic = (k, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" fill="${k==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const iconBtn = (i, t, f, on = false) => `<button title="${t}" aria-label="${t}" class="tool ${on?'on':''}" onclick="${f}">${ic(i)}</button>`;
const title = (i, t) => `<h2 class="title">${ic(i)}${t}</h2>`
const clock = n => [Math.floor(n / 60), n % 60].map(v => String(v).padStart(2, '0')).join(':')
const num = n => n.toLocaleString('id-ID', {
  maximumFractionDigits: 2
})
let notice;
$('note').textContent = ''

function toast(t) {
  $('note').textContent = t;
  clearTimeout(notice);
  notice = setTimeout(() => $('note').textContent = '', 3000)
}

function modal(t, html) {
  $('dialog').innerHTML = `<div class="between"><h2>${t}</h2>${iconBtn('close','Tutup',"$('dialog').close()")}</div><div class="copy">${html}</div>`;
  $('dialog').showModal()
}
$('help').innerHTML = ic('help');
$('help').onclick = () => {
  pauseMission();
  modal('Panduan FireMind', '<p>Tekan <b>Mulai</b> untuk menjalankan misi atau gunakan tombol satu langkah. Pilih BFS untuk langkah tersedikit atau A* untuk biaya terendah. Pilih korban pada peta atau daftar untuk mengubah masukan fuzzy.</p><p>Gunakan Editor untuk mengubah medan. Tombol ulang memulihkan skenario awal dan membuang suntingan. Pilih skenario Dinamis untuk melihat api menyebar.</p><p>Python menjalankan simulasi, penilaian fuzzy dan eksperimen. Setiap tab memiliki misi tersendiri. Perubahan hilang saat halaman dimuat ulang.</p><p><b>Pintasan</b> · Spasi untuk mulai atau jeda, N untuk satu langkah, Ctrl+Z dan Ctrl+Y untuk menyunting. Gunakan tombol panah dan Enter saat peta mendapat fokus.</p><p>Ikon mata menampilkan simpul yang diperiksa. Ikon lapisan menandai bahaya medan dengan warna merah. Belah ketupat menunjukkan prediksi tiga gelombang api berikutnya. Kotak biru menandai sasaran air. Pilih sel untuk melihat biaya, bahaya medan dan prediksi kedatangan api. Waktu di bawah peta menunjukkan durasi terpakai dan sisa batas misi.</p>')
};


const art = `<svg viewBox="0 0 300 166" role="img" aria-label="Robot pemadam beroda rantai dengan meriam air">
<defs>
<linearGradient id="paint" x2="0" y2="1"><stop stop-color="#ffb764"/><stop offset=".55" stop-color="#ff7328"/><stop offset="1" stop-color="#c53d0c"/></linearGradient>
<linearGradient id="steel" x2=".3" y2="1"><stop stop-color="#a4b6c7"/><stop offset=".4" stop-color="#445469"/><stop offset="1" stop-color="#182230"/></linearGradient>
<pattern id="floor" width="38" height="19" patternUnits="userSpaceOnUse"><path d="M0 9.5 19 0 38 9.5 19 19Z" stroke="#405264" stroke-width=".6" fill="none"/></pattern>
<g id="track"><path fill="url(#steel)" d="M0 4L22-6h103l6 26-22 12H0Z"/><rect y="2" x="-8" width="132" height="36" rx="17" fill="#0a0f16" stroke="#455365" stroke-width="5" stroke-dasharray="6 3"/><rect y="8" x="0" width="116" height="24" rx="12" fill="#1c2735" stroke="#070c12" stroke-width="4"/>
${[12,35,58,81,104].map(x=>`<circle cx="${x}" cy="20" r="9" fill="url(#steel)" stroke="#0b1119" stroke-width="2"/><circle cx="${x}" cy="20" r="4.5" fill="#151e2b"/><circle cx="${x}" cy="20" r="2" fill="#8994a1"/>`).join('')}</g>
</defs>
<path d="M0 75h300v91H0z" fill="url(#floor)" opacity=".55"/><ellipse cx="148" cy="125" rx="106" ry="27" fill="#090e15" opacity=".82"/>
<g transform="translate(6 -5)">
<use href="#track" transform="translate(112 93) skewY(-9) scale(.91 1)"/>
<path d="M64 83L185 62l49 24v30l-120 24-50-24Z" fill="#18212d" stroke="#455164"/>
<path d="M63 75l111-19 61 26-121 24Z" fill="#ff9e4a"/><path d="M114 106l121-24-4 26-117 24Z" fill="#c54a17"/><path d="M63 75l51 31v26l-51-31Z" fill="#98401c"/>
<path d="M120 101l101-20 4-10-36-15-83 15Z" fill="#374355"/>
<path d="M72 67l107-18 31 15-103 23Z" fill="#ffb66e"/><path d="M107 87l103-23v26l-104 21Z" fill="url(#paint)"/><path d="M72 67l35 20v24L72 91Z" fill="#c4531d"/>
<path d="M81 76v13m6-10v14m6-10v13m6-10v13" stroke="#381e1a" stroke-width="3"/>
<path d="M116 91l24-5v13l-24 5Z" fill="#101b29"/><path d="M119 95l17-4m-17 8 17-4" stroke="#718094" stroke-width="2"/>
<text x="150" y="100" transform="skewY(-12)" font-family="Arial" font-weight="900" font-size="14" fill="#fff" dy="27">FM-01</text>
<path d="M207 74l25 10-3 17-23-10Z" fill="#293747" stroke="#566575"/><path d="M211 80l16 7-1 6-16-7Z" fill="#94f6ff" stroke="#5cdcff" stroke-width="2"/>
<use href="#track" transform="translate(58 118) skewY(-10)"/>
<path d="M48 119l13-11 109-20 20 9-129 24Z" fill="url(#paint)" stroke="#ff9948"/><path d="M48 119l13 2 129-24v5L58 126Z" fill="#974324"/>
<path d="M89 67V28" stroke="#8796a5" stroke-width="3"/><path d="M89 33V19" stroke="#b7c4d4" stroke-width="1.5"/>
<path d="M111 61V49h20v12" fill="#293749"/><rect class="beacon" x="113" y="42" width="16" height="12" rx="4" fill="#ff5335"/><rect x="116" y="44" width="7" height="7" rx="2" fill="#ffc090"/>
<ellipse cx="157" cy="64" rx="29" ry="10" fill="#202733"/><ellipse cx="157" cy="60" rx="26" ry="9" fill="url(#steel)"/>
<path d="M140 61V42l13-10 18 3 6 22-12 9h-18Z" fill="url(#paint)" stroke="#bc4c1e"/>
<g transform="rotate(-16 158 42)"><rect x="154" y="33" width="73" height="17" rx="4" fill="url(#steel)" stroke="#0f1722"/><rect x="173" y="31" width="24" height="21" rx="4" fill="url(#paint)"/><path d="M180 32v20m8-20v20" stroke="#a93f0b" stroke-width="3"/><rect x="218" y="29" width="20" height="25" rx="5" fill="url(#steel)"/><ellipse cx="237" cy="41" rx="7" ry="12" fill="#121a25" stroke="#718091" stroke-width="3"/></g>
<circle cx="154" cy="47" r="13" fill="#ec6927"/><circle cx="154" cy="47" r="9" fill="url(#steel)"/><circle cx="154" cy="47" r="4" fill="#141d28"/>
</g></svg>`;
