# FireMind

Simulasi robot pemadam kebakaran otonom berbasis web menggunakan algoritma BFS, A*, dan Logika Fuzzy untuk pencarian jalur, penyebaran api, dan penentuan prioritas evakuasi korban. Tugas Besar Praktikum Kecerdasan Buatan.

**Tahap 8 · [Pengujian dan eksperimen formal](docs/08-eksperimen-firemind/README.md).** Hasil mencakup 100 pencarian, 18 kombinasi Fuzzy, bukti perubahan rute dan delapan misi lengkap. Tersedia tabel, grafik, data mentah dan analisis untuk Bab III dan IV.

Flask menangani keadaan misi, pemilihan target, perencanaan rute dan pengukuran waktu. Browser mengirimkan aksi serta menampilkan respons di Canvas. Jalankan `app.py` untuk menggunakan versi ini. Berkas HTML dalam `docs/` tetap merupakan prototipe mandiri Tahap 3.

## Menjalankan di Windows

Gunakan Python 3.14 dan browser modern. Versi yang diuji adalah Python 3.14.5. Buka PowerShell di folder yang memuat `app.py`. Pada pemasangan pertama, jalankan dua perintah berikut. Pengunduhan pustaka memerlukan internet.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Jalankan aplikasi dari folder yang sama.

```powershell
.\.venv\Scripts\python.exe app.py
```

Buka [FireMind di komputer ini](http://127.0.0.1:5000/). Alamat tersebut hanya melayani komputer lokal. Tekan **Ctrl+C** di terminal untuk menghentikan server. Untuk penggunaan berikutnya cukup jalankan perintah terakhir. Halaman Flask mengambil semua aset dari proyek, tanpa CDN.

## Mencoba satu misi

1. Pilih **Gedung A · Acuan** dan tekan **Mulai**. Gunakan **Jeda** atau tombol satu langkah untuk memeriksa posisi robot, baterai, air dan targetnya.
2. Ganti **A*** menjadi **BFS** untuk membandingkan rute. Ikon mata menampilkan simpul yang diperiksa.
3. Di **Editor peta**, pilih alat lalu klik sebuah sel. Pilih **Gunakan peta** untuk kembali ke simulasi. **Ulang** membuang suntingan dan memuat skenario awal.
4. Pilih korban untuk mencoba dua masukan di **Lab algoritma**. Periksa grafik dan aturan aktif sebelum menekan **Terapkan ke simulasi**.
5. Pada **Eksperimen**, tekan **Jalankan uji**. Dengan konfigurasi bawaan, kasus P4 menunjukkan enam langkah berbiaya 11 untuk BFS dan delapan langkah berbiaya 8 untuk A*. Hasil dapat diekspor sebagai CSV.
6. Untuk melihat penyebaran api, pilih **Gedung A · Dinamis**. Pada konfigurasi bawaan, api pertama menyebar ke (2,3) pada detik ketiga.

## Membaca dasbor

- **Peta** menampilkan gerakan robot, arah rute, api dan penyemprotan air. Arahkan kursor atau sentuh sel untuk membaca koordinat dan biaya. Ikon lapisan menampilkan bahaya medan dengan warna merah. Nilai bahaya manual di lab hanya memengaruhi skor korban tersebut. Gerakan animasi mengikuti pengaturan pengurangan gerak di perangkat.
- **Pencarian rute** menunjukkan sisa langkah, biaya dan simpul untuk target aktif. **Statistik** menampilkan total langkah dan biaya yang telah ditempuh, jumlah isi ulang serta sel yang dipadamkan. Menjemput, menurunkan dan mengisi ulang menghabiskan waktu tanpa menambah langkah.
- **Editor peta** menyimpan riwayat suntingan saat jeda. Sebelum detik pertama, editor juga memeriksa konektivitas korban dan stasiun serta keberadaan minimal satu api. Langkah simulasi berikutnya atau pengulangan misi menghapus riwayat suntingan.
- **Lab algoritma** memperlihatkan derajat keanggotaan, kekuatan aturan, agregasi dan skor. Contoh **Kritis** mengatur kesehatan ke 10 dan bahaya ke 90. Pada misi baru, terapkan contoh ini ke korban 4 untuk melihat perubahan target dari korban 8 ke korban 4.
- **Eksperimen** membandingkan jalur pada dua peta dengan skala yang sama. Pilih P1–P5 dan ganti metrik antara biaya, langkah, simpul atau waktu. Label PY07 pada tabel dan CSV menandai versi aplikasi Tahap 7.

| Pintasan | Fungsi |
|---|---|
| Spasi | Mulai atau jeda ketika fokus berada di luar tombol dan isian |
| N | Maju satu detik saat dijeda |
| Panah dan Enter | Pindah dan pilih sel ketika peta mendapat fokus |
| Ctrl+Z dan Ctrl+Y | Urungkan dan ulangi perubahan di editor |

## Susunan proyek

| Lokasi | Fungsi |
|---|---|
| [app.py](app.py) | Satu pintu masuk Flask untuk halaman utama dan `GET /api/config` |
| [config/](config/) | Parameter misi, peta dan pasangan titik uji |
| [simulation/environment.py](simulation/environment.py) | Memeriksa format peta, keterjangkauan awal dan parameter |
| [algorithms/contracts.py](algorithms/contracts.py) | Format hasil pencarian, urutan simpul dan prioritas |
| [experiments/scenarios.py](experiments/scenarios.py) | Validasi pasangan uji dan jumlah pengulangan |
| [templates/index.html](templates/index.html) | Halaman utama dan konfigurasi awal yang dikirim Flask |
| [static/css/](static/css/) dan [static/js/](static/js/) | Gaya, ikon, panel simulasi, gambar peta, komunikasi dengan Flask, lab dan eksperimen |
| [tests/](tests/) | Pengujian algoritma, misi, konfigurasi dan API |
| [docs/](docs/) | Konsep, rancangan dan prototipe mandiri |

## Alur keputusan di Python

1. [Penyebaran api](simulation/fire.py) menggunakan BFS banyak sumber. Setiap interval hanya satu lapisan menyala. Asap merambat hingga dua langkah melalui lorong. Sel yang dipadamkan menjadi basah dan tidak menyala lagi.
2. [Fuzzy Mamdani](algorithms/fuzzy.py) menilai kesehatan dan bahaya pada skala 0–100. Tiga himpunan per variabel menghasilkan sembilan aturan. Inferensi memakai minimum, agregasi maksimum dan defuzzifikasi centroid. Skor menentukan prioritas, tanpa mengubah biaya medan. Contoh H = 90 dengan D = 10 dan D = 90 menghasilkan skor sekitar 18,57 dan 81,43.
3. [BFS](algorithms/bfs.py) memakai antrean FIFO untuk meminimalkan langkah. [A*](algorithms/astar.py) memakai antrean prioritas dengan f = g + h. Setiap langkah mengurangi jarak Manhattan paling banyak satu. Karena setiap langkah menelan setidaknya biaya minimum, jarak Manhattan dikalikan biaya minimum tidak melebihkan biaya sisa pada peta tetap.
4. [Pengendali](simulation/robot.py) memeriksa kelayakan perjalanan pergi, pengantaran dan cadangan baterai menuju stasiun. Jika skor sama, robot mempertimbangkan biaya rute lalu ID. Ketika akses terputus, robot mendahulukan pemadaman yang dapat membuka jalan. Robot tidak masuk ke sel api aktif.
5. [Mesin misi](simulation/engine.py) menjalankan satu aksi per detik simulasi. Perubahan medan atau metode membatalkan cache rute. [API Flask](simulation/api.py) menyimpan maksimal 16 misi terakhir di memori proses. Memuat ulang tab membuat misi baru. Menghentikan server menghapus seluruh keadaan misi.
6. [Eksperimen](experiments/benchmark.py) menjalankan BFS dan A* tanpa cache pada peta acuan, terpisah dari misi. Waktu diukur dengan `perf_counter_ns` dari awal pencarian sampai rute tersusun. Sel awal tidak dikenai biaya. Simpul yang diperiksa mencakup tujuan dan tidak menghitung entri antrean usang. CSV memuat setiap pengulangan, tabel menampilkan waktu rata-rata dalam milidetik.

## Keputusan rover pada Tahap 7

Rancangan awal di `docs/` mencatat batas satu penumpang dan aturan lama. Perubahan berikut berlaku pada aplikasi Python. Peta, kesehatan awal, laju api, persediaan awal, biaya dan batas waktu 600 detik tetap sama.

- **Prediksi api.** BFS banyak sumber menghitung gelombang pertama yang dapat mencapai setiap sel tanpa intervensi. Tembok, lantai basah, stasiun dan zona evakuasi menghalangi penyebaran. Waktu relatif hingga api tiba sama dengan jumlah gelombang dikali interval, dikurangi waktu yang telah berjalan dalam interval. Lapisan bahaya menandai tiga gelombang berikutnya dengan belah ketupat. Arahkan kursor ke sel untuk melihat estimasinya.
- **Fuzzy.** D otomatis mengambil nilai terbesar antara bahaya medan dan `max(0, 100 − 5 × detik menuju api)`. Komponen prediksi nol untuk sel yang tidak akan terbakar. D manual hanya mengganti masukan skor. Pemeriksaan keselamatan tetap aktif. Bahaya rendah memakai trapesium [0,0,10,30], sedang [10,30,50,80] dan tinggi [50,80,100,100]. Aturan kesehatan sedang dan bahaya sedang kini menghasilkan prioritas tinggi. Pada peta acuan, korban 3 (55,20) memperoleh 58,72 dan korban 6 (45,0) memperoleh 54,41.
- **Evakuasi atau pemadaman.** Rover mengutamakan pengantaran penumpang dan target prioritas yang layak dengan kesehatan paling banyak 20. Untuk melindungi beberapa korban, rover membandingkan waktu tiba api sebelum dan sesudah satu semprotan. Bila setidaknya dua korban mendapat tambahan waktu, rover dapat memadamkan sumber sebelum gelombang berikutnya atau membasahi lantai pintu sempit sebelum api tiba. Kotak biru menandai sasaran. Kedua aksi memakai air dan waktu yang sama. Lantai yang dibasahi tetap bisa dilalui dengan biaya lantai basah.
- **Rute.** Setiap perubahan medan membatalkan cache. Setiap keputusan memeriksa waktu kedatangan api sepanjang rute, termasuk saat meninggalkan sel. Jika rute pilihan akan terlambat, BFS dengan batas waktu mencari jalur alternatif dan dasbor menampilkan metode aktual. Uji pencarian pada peta acuan memakai masing-masing algoritma tanpa peralihan.
- **Kursi kedua.** Saat kembali ke E, rover bisa menjemput satu korban di sel yang dilalui tanpa memutar. Rover memeriksa waktu untuk menjemput dan menurunkan kedua korban, kedatangan api, baterai dan cadangan menuju stasiun. Satu aksi menurunkan satu korban. Pada peta acuan dengan A*, amati korban 8 dan 5 bersama pada 00:28. Keduanya tercatat selamat pada 00:36.
- **Statistik.** Dasbor menampilkan alasan tindakan, muatan, waktu terpakai dan sisa waktu. Statistik merangkum penjemputan ganda, jumlah pengantaran selesai, sel yang dibasahi dan laju evakuasi dalam korban selamat per menit simulasi. Skor efisiensi ini bisa turun selama pemadaman setelah evakuasi.

### Pemeriksaan integrasi bawaan

| Peta | Metode pilihan | Selamat | Waktu | Langkah | Biaya | Api tersisa |
|---|---|---:|---:|---:|---:|---:|
| Acuan | BFS | 8/8 | 03:48 | 207 | 239 | 0 |
| Acuan | A* | 8/8 | 04:04 | 223 | 254 | 0 |
| Dinamis | BFS | 6/8 | 09:57 | 475 | 1121 | 0 |
| Dinamis | A* | 6/8 | 09:47 | 465 | 1051 | 0 |

Angka ini berasal dari misi lengkap tanpa suntingan. Jumlah biaya bergantung pada urutan perjalanan, kesempatan menjemput penumpang kedua dan perubahan medan. Optimalitas A* berlaku per pencarian pada peta tetap. Gunakan tab Eksperimen untuk membandingkan titik awal dan tujuan yang sama.

**Batasan.** Prediksi mengasumsikan api menyebar deterministik dan lantai tetap basah sampai akhir misi. Keputusan mempertimbangkan satu semprotan pada satu waktu. Rover belum mengoptimalkan seluruh urutan penyelamatan dan belum menjamin semua korban selamat. Hasil ini adalah uji integrasi, terpisah dari eksperimen formal Tahap 8.

## Konfigurasi tanpa mengubah kode

Hentikan aplikasi, simpan perubahan dalam berkas JSON, lalu jalankan ulang. Jika validasi gagal, baca pesan kesalahan di terminal. Gunakan [konfigurasi aktif](http://127.0.0.1:5000/api/config) untuk memeriksa nilai yang dimuat.

- [settings.json](config/settings.json) mengatur kapasitas angkut (`cargo_capacity` bernilai 1 atau 2), delapan nilai kesehatan menurut urutan ID, kapasitas baterai dan air, pemakaian air per aksi, interval api dan batas waktu dalam detik. Biaya masuk sel harus positif dengan minimal tiga tingkat berbeda.
- [gedung-a.json](config/maps/gedung-a.json) menyimpan 25 baris sepanjang 25 karakter. Koordinat [x,y] berawal dari [0,0] di kiri atas. Gunakan `#` untuk tembok, `.` lantai, `~` lantai basah, `E` evakuasi, `S` stasiun, `F` api dan angka 1–8 untuk korban. Skenario dinamis mengubah satu sel basah pada `dynamic_opening` menjadi lantai biasa.
- [experiments.json](config/experiments.json) berisi minimal lima pasangan titik berbeda dan minimal sepuluh pengulangan per metode. Uji memakai salinan peta acuan. Perubahan editor hanya berlaku dalam sesi browser.

## Pengujian

```powershell
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

Jalankan pengujian dengan peta bawaan. Satu pengujian memeriksa kesamaan peta dengan rancangan Tahap 2. Pengujian Flask memakai klien internal sehingga tidak perlu menyalakan server terlebih dahulu.

### Mengulang eksperimen formal

Dari akar proyek, gunakan konfigurasi bawaan dan jalankan perintah berikut tanpa menyalakan Flask.

```powershell
.\.venv\Scripts\python.exe -m experiments.formal
```

[Skrip Tahap 8](experiments/formal.py) menghasilkan tujuh CSV dan tiga grafik PNG di `build/eksperimen/`. Hasil pengukuran yang dianalisis tetap tersedia di [docs/08-eksperimen-firemind](docs/08-eksperimen-firemind/README.md). Waktu komputasi bisa berubah saat diukur ulang.

## Pustaka dan acuan

[requirements.txt](requirements.txt) mencantumkan versi Flask, NumPy, SciPy, Scikit-Fuzzy, Matplotlib, Packaging dan NetworkX. Implementasi pencarian menggunakan pustaka standar Python. NetworkX hanya digunakan pada pengujian pembanding. Scikit-Fuzzy digunakan untuk fungsi keanggotaan dan centroid.

- [Konsep dan spesifikasi](docs/01-spesifikasi-firemind.md)
- [Perancangan sistem](docs/02-perancangan-sistem-firemind.md)
- [Prototipe mandiri](docs/03-prototipe-ui-ux-firemind.html) dapat diunduh dan dibuka tanpa server. Perubahan konfigurasi Flask berlaku pada aplikasi di `app.py`.

Acuan proyek mencakup modul praktikum BFS, A*, Fuzzifikasi, panduan tugas besar dan arahan asprak. ChatGPT membantu menyusun rancangan, prototipe, implementasi Python dan JavaScript, dokumentasi serta pengujian algoritma, integrasi dan optimalisasi keputusan rover Tahap 7. Pada Tahap 8, ChatGPT melalui Codex membantu menyusun dan menjalankan eksperimen, membuat grafik, memeriksa data dan menulis analisis. Daftar sumber dan cakupan bantuan AI akan diperbarui sesuai implementasi akhir.
