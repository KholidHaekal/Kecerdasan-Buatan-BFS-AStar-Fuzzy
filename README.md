# FireMind

Simulasi robot pemadam kebakaran otonom berbasis web menggunakan algoritma BFS, A*, dan Logika Fuzzy untuk pencarian jalur, penyebaran api, dan penentuan prioritas evakuasi korban. Tugas Besar Praktikum Kecerdasan Buatan.

**Tahap 4 · Kerangka aplikasi.** Flask membaca dan memeriksa konfigurasi, menyajikan antarmuka dan menyediakan data awal. Navigasi, simulasi dan eksperimen saat ini memakai logika JavaScript dari prototipe Tahap 3. Mesin simulasi dan ketiga metode dalam Python akan dikembangkan mulai Tahap 5. Angka waktu pada halaman Eksperimen hanya berlaku untuk pratinjau browser.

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

## Susunan proyek

| Lokasi | Fungsi |
|---|---|
| [app.py](app.py) | Satu pintu masuk Flask untuk halaman utama dan `GET /api/config` |
| [config/](config/) | Parameter misi, peta dan pasangan titik uji |
| [simulation/environment.py](simulation/environment.py) | Memeriksa format peta, keterjangkauan awal dan parameter |
| [algorithms/contracts.py](algorithms/contracts.py) | Format hasil pencarian dan prioritas untuk modul Python |
| [experiments/scenarios.py](experiments/scenarios.py) | Validasi pasangan uji dan jumlah pengulangan |
| [templates/index.html](templates/index.html) | Halaman utama dan konfigurasi awal yang dikirim Flask |
| [static/css/](static/css/) dan [static/js/](static/js/) | Gaya, ikon, panel simulasi, gambar peta, logika pratinjau, lab dan eksperimen |
| [tests/](tests/) | Pengujian aplikasi, konfigurasi dan format hasil |
| [docs/](docs/) | Konsep, rancangan dan prototipe mandiri |

## Konfigurasi tanpa mengubah kode

Hentikan aplikasi, simpan perubahan dalam berkas JSON, lalu jalankan ulang. Jika validasi gagal, baca pesan kesalahan di terminal. Gunakan [konfigurasi aktif](http://127.0.0.1:5000/api/config) untuk memeriksa nilai yang dimuat.

- [settings.json](config/settings.json) mengatur delapan nilai kesehatan menurut urutan ID, kapasitas baterai dan air, pemakaian air per aksi, interval api dan batas waktu dalam detik. Biaya masuk sel harus positif dengan minimal tiga tingkat berbeda.
- [gedung-a.json](config/maps/gedung-a.json) menyimpan 25 baris sepanjang 25 karakter. Koordinat [x,y] berawal dari [0,0] di kiri atas. Gunakan `#` untuk tembok, `.` lantai, `~` lantai basah, `E` evakuasi, `S` stasiun, `F` api dan angka 1–8 untuk korban. Skenario dinamis mengubah satu sel basah pada `dynamic_opening` menjadi lantai biasa.
- [experiments.json](config/experiments.json) berisi minimal lima pasangan titik berbeda dan minimal sepuluh pengulangan per metode. Uji memakai salinan peta acuan. Perubahan editor hanya berlaku dalam sesi browser.

## Pengujian

```powershell
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

Jalankan pengujian dengan peta bawaan. Satu pengujian memeriksa kesamaan peta dengan rancangan Tahap 2. Pengujian Flask memakai klien internal sehingga tidak perlu menyalakan server terlebih dahulu.

## Pustaka dan acuan

[requirements.txt](requirements.txt) mencantumkan versi Flask, NumPy, SciPy, Scikit-Fuzzy, Matplotlib, Packaging dan NetworkX. NetworkX diperlukan oleh modul kontrol Scikit-Fuzzy. Pencarian BFS dan A* ditulis sendiri.

- [Konsep dan spesifikasi](docs/01-spesifikasi-firemind.md)
- [Perancangan sistem](docs/02-perancangan-sistem-firemind.md)
- [Prototipe mandiri](docs/03-prototipe-ui-ux-firemind.html) dapat diunduh dan dibuka tanpa server. Perubahan konfigurasi Flask berlaku pada aplikasi di `app.py`.

Acuan proyek mencakup modul praktikum BFS, A*, Fuzzifikasi, panduan tugas besar dan arahan asprak. ChatGPT membantu menyusun rancangan, prototipe, struktur aplikasi, dokumentasi dan pengujian awal. Daftar sumber dan cakupan bantuan AI akan diperbarui sesuai implementasi akhir.
