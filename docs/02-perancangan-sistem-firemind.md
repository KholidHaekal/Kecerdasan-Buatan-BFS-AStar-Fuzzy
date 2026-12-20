# FireMind — Perancangan sistem

Tahap 2 · Bahan Bab II dan rancangan pengujian Bab III · [Spesifikasi Tahap 1](01-spesifikasi-firemind.md)

Robot membawa satu korban per perjalanan. **Fuzzy memilih korban, BFS atau A* memilih rute, dan BFS terpisah memperbarui api.** Contohnya, korban di balik asap dapat memperoleh prioritas tinggi, tetapi robot tetap memilih koridor yang lebih murah untuk mencapainya. Skor prioritas tidak mengubah bobot peta.

## 1. Arsitektur aplikasi

```mermaid
flowchart LR
    U["Pengguna"] --> W["Web dan Canvas"]
    W -->|Perintah| A["Flask dalam app.py"]
    A --> M["Mesin simulasi"]
    M --> F["BFS api dan asap"]
    F --> P["Peta dan kondisi korban"]
    J["Konfigurasi JSON"] --> P
    P --> D["Pengendali robot"]
    D --> Q["Fuzzy Mamdani"]
    Q -->|Prioritas| D
    D --> R["BFS atau A-star"]
    R -->|Rute dan biaya| D
    D -->|Satu aksi| M
    M --> L["Status dan hasil uji"]
    L --> W
    L --> C["CSV untuk laporan"]
```

Python Flask menjalankan satu program utama. Server menyimpan keadaan simulasi. JavaScript menggambar keadaan terakhir dan meneruskan perintah pengguna. Kecepatan animasi tidak mengubah waktu simulasi.

| Komponen | Masukan | Keluaran |
|---|---|---|
| Lingkungan | JSON peta, posisi, kesehatan, biaya dan interval | Grid tervalidasi, daftar korban, nomor revisi peta |
| Mesin simulasi | Keadaan awal, aksi, detik simulasi | Keadaan baru, kejadian dan status misi |
| Pencarian | Salinan grid, awal, tujuan, metode | Rute, langkah, biaya, simpul diperiksa, durasi, status |
| Fuzzy | Kesehatan H dan bahaya D tiap korban | Skor P dan aturan yang aktif |
| Pengendali | Skor, hasil pencarian, air, baterai, muatan | Target, aksi berikut dan alasan |
| Eksperimen | Peta tetap, pasangan titik, pengulangan | Catatan per percobaan dan tabel rata-rata |

### Interaksi web

- **Simulasi** menampilkan robot, korban, api, asap, rute, sumber daya dan alasan keputusan. Kontrol mencakup mulai, jeda, satu langkah, ulang dan pilihan BFS atau A*.
- **Editor** menerima perubahan saat jeda. Tolak objek di luar grid, biaya nonpositif, titik awal ganda dan tembok di atas objek. Simpan peta awal terpisah agar tombol ulang dapat memulihkan percobaan.
- **Laboratorium algoritma** menampilkan simpul yang diperiksa, tiga grafik keanggotaan dan nilai H, D, P. Mode manual menandai nilai yang ditimpa dan menyediakan tombol kembali ke nilai simulasi.
- **Eksperimen** menjalankan uji pada salinan peta tanpa animasi. Tabel dan CSV memakai ID skenario, versi konfigurasi dan nomor pengulangan yang sama.

## 2. Peta acuan dan data

Koordinat (x,y) dihitung dari (0,0) di kiri atas. x bertambah ke kanan, y ke bawah. Grid diakses sebagai grid[y][x]. Setiap gerakan menuju satu tetangga ortogonal. Urutan tetap adalah atas, kanan, bawah, kiri.

```text
#########################
#.#.....#.......#.....#.#
##F#....#.......#....#F##
#.~.....#.......#.....~.#
#...1.......2.......3...#
#.......#.......#.......#
#.......#.......#.......#
#.......#.......#.......#
####.#######.#######.####
#.......#.......#.......#
#.......#.~~~~~.#.......#
#.......#.......#.......#
#...S.4.....E.....5.S...#
#.......#.......#.......#
#.......#.~~~~~.#.......#
#.......#.......#.......#
####.#######.#######.####
#.......#.......#.......#
#.......#.......#.......#
#.......#.......#.......#
#...6.......7.......8...#
#.......#.......#.....~.#
#.......#.......#....#F##
#.......#.......#.....#.#
#########################
```

| Simbol | Arti |
|---|---|
| E | Titik awal sekaligus zona evakuasi (12,12) |
| S | Stasiun isi ulang di (4,12) dan (20,12) |
| 1–8 | ID korban dengan H awal berturut-turut 35, 70, 55, 90, 90, 45, 65, 25 |
| F | Api di (2,2), (22,2), (22,22) |
| # | Tembok |
| . dan ~ | Lantai biasa dan basah |

**Skenario tetap.** Tiga sumber api dibatasi tembok dan lantai basah. Robot dapat memadamkannya dari (2,3), (22,3) dan (22,21). Dari E, jarak minimum dalam langkah ke korban 1–8 adalah 16, 8, 16, 6, 6, 16, 8 dan 16. Angka ini menjadi acuan pemeriksaan peta.

**Skenario dinamis.** Muat ulang peta dan ubah (2,3) dari basah menjadi lantai biasa sebelum mulai. Pada detik 3 api mencapai (2,3). Pada detik 6 api mencapai (1,3), (3,3) dan (2,4) bila belum dipadamkan. Demonstrasikan perubahan ini terpisah dari uji waktu.

Konfigurasi JSON memuat baris peta, kesehatan per ID, bobot, kapasitas, interval api dan batas waktu. Simpan keadaan berjalan secara terpisah dengan waktu, revisi, posisi robot, muatan, air, baterai, tujuan, rute tersisa, api aktif, sel basah serta status korban. Status korban hanya dapat berubah dari menunggu menjadi diangkut lalu selamat, atau dari menunggu menjadi gugur. Jika robot rusak saat mengangkut, catat korban tersebut sebagai belum dievakuasi.

## 3. Alur satu detik simulasi

```mermaid
flowchart TD
    A["Muat dan validasi peta"] --> B["Majukan waktu satu detik"]
    B --> C["Perbarui api bila waktunya, lalu asap dan korban"]
    C --> X{"Robot masih berfungsi?"}
    X -->|Tidak| Z["Rekap misi"]
    X -->|Ya| D{"Membawa korban?"}
    D -->|Ya| E["Tuju zona evakuasi"]
    D -->|Tidak| F["Hitung prioritas dan cek akses"]
    F --> G{"Ada korban yang dapat dijemput?"}
    G -->|Ya| H["Pilih korban"]
    G -->|Tidak| I["Cari posisi pemadaman"]
    E --> J["Cek rute dan cadangan sumber daya"]
    H --> J
    I --> J
    J --> K{"Aksi layak?"}
    K -->|Ya| L["Gerak, angkut, turunkan, padamkan atau isi ulang"]
    K -->|Tidak| N{"Ada alternatif yang layak?"}
    N -->|Ya| O["Pilih target lain, stasiun atau api penghalang"]
    O --> J
    N -->|Tidak| Z
    L --> T["Catat satu aksi dan perbarui tampilan"]
    T --> U{"Selesai atau waktu habis?"}
    U -->|Tidak| B
    U -->|Ya| Z
```

- Mulai pada detik 0 dengan peta awal. Satu detik mengizinkan satu aksi. Jeda menghentikan perubahan waktu. Aksi terakhir diizinkan pada detik 600.
- Jika robot membawa korban, pertahankan tujuan E. Jika kosong, urutkan korban hidup yang terjangkau berdasarkan P menurun, biaya rute naik, lalu ID naik. Tinjau ulang ketika keadaan korban, peta atau metode berubah. Invalidasi rute lama sebelum melangkah.
- Angkut hanya pada sel korban dan turunkan hanya di E. Korban dihitung selamat setelah diturunkan. Pemadaman dilakukan dari tetangga ortogonal api. Dahulukan api yang membuka akses ke tujuan, lalu posisi pemadaman terjangkau termurah. Jika seri, gunakan urutan baris lalu kolom.
- Baterai awal 100, berkurang satu per langkah. Air awal 100, berkurang 10 per pemadaman. Isi ulang keduanya dalam satu aksi di S. Sebelum menjemput, jumlahkan langkah rute aktual ke korban, ke E dan ke S terjangkau terdekat dari E. Untuk pemadaman, sisakan langkah ke S dari posisi pemadaman. Biaya medan dan jumlah langkah dicatat terpisah.
- Bila cadangan kurang, cari stasiun yang dapat dicapai. Jika satu tangki penuh tetap tidak cukup, lewati target itu pada keputusan saat ini. Periksa setiap alternatif sekali per keputusan agar robot tidak terus mengisi ulang. Saat jalur pulang terputus, pertahankan muatan dan coba buka akses dengan pemadaman.
- Hentikan ketika semua korban sudah selamat atau gugur dan tidak ada api, waktu habis, robot terbakar atau seluruh alternatif habis. **Berhasil penuh** jika delapan korban selamat dan api habis, **sebagian** jika setidaknya satu selamat tanpa memenuhi syarat penuh, **gagal** jika tidak ada yang selamat. Simpan penyebab berhenti.

## 4. Pencarian dan penyebaran api

BFS dan A* ditulis sendiri. Contoh NetworkX di modul A* hanya digunakan untuk memeriksa hasil sesuai ketentuan tugas besar IV.B.

| Aspek | BFS | A* |
|---|---|---|
| Struktur | Antrean FIFO dengan deque | Antrean prioritas dengan heapq |
| Tujuan | Langkah paling sedikit | Total biaya masuk sel paling kecil |
| Aturan pembaruan | Tandai saat masuk antrean | Ganti induk jika biaya baru lebih kecil |
| Urutan jika seri | Urutan tetangga | Nilai f terkecil lalu urutan masuk |

```text
BFS(awal, tujuan)
  masukkan awal ke antrean dan tandai sudah ditemukan
  selama antrean berisi simpul
    keluarkan simpul pertama u dan hitung sebagai diperiksa
    jika u adalah tujuan, susun jalur melalui induk
    untuk setiap tetangga sah v yang belum ditemukan
      tandai v, simpan induk[v] = u, masukkan v
  kembalikan status tidak terjangkau

A_STAR(awal, tujuan)
  g[awal] = 0, nilai g lainnya tak hingga
  masukkan awal dengan prioritas h(awal)
  selama antrean prioritas berisi simpul
    ambil u dengan f terkecil, abaikan entri dengan g usang
    hitung u sebagai diperiksa
    jika u adalah tujuan, susun jalur melalui induk
    untuk setiap tetangga sah v
      baru = g[u] + biaya_masuk(v)
      jika baru < g[v]
        g[v] = baru, induk[v] = u
        masukkan v dengan prioritas baru + h(v)
  kembalikan status tidak terjangkau
```

Biaya masuk adalah nilai maksimum yang berlaku pada sel tersebut. Lantai normal bernilai 1, basah 2, asap ringan 3, asap tebal 5 dan tetangga langsung api 8. Api dan tembok tidak dapat dilalui. Sel awal tidak dikenai biaya. Karena sel tepat di samping api juga berasap tebal, biaya 8 mengalahkan 5. Asap tebal tetap memengaruhi kesehatan.

**Heuristik.** Gunakan h = (|x − x tujuan| + |y − y tujuan|) × biaya minimum sel yang dapat dilalui. Satu langkah empat arah mengurangi jarak Manhattan paling banyak satu unit. Setiap langkah setidaknya menelan biaya minimum sehingga h tidak melebihi biaya optimal. Hitung ulang nilai minimum jika konfigurasi berubah. Jaminan ini berlaku untuk satu keadaan peta.

**Api.** Gunakan antrean BFS banyak sumber yang terpisah dari pencarian robot. Setiap tiga detik, proses satu lapisan secara serentak. Lewati sumber yang sudah padam, tembok, lantai basah, E dan S. Gabungkan sel tujuan yang sama sebelum menyalakan api baru. Pemadaman mengubah sel menjadi basah sampai misi selesai.

**Asap.** Setelah perubahan api, telusuri lorong dari semua api aktif hingga dua langkah tanpa menembus tembok. Jarak satu memberi asap tebal dan jarak dua memberi asap ringan. Setiap gelombang kurangi H korban menunggu sebesar 5 atau 2 sesuai asap terpekat, satu kali per korban. Korban di api aktif atau dengan H nol gugur sebelum pemilihan target.

## 5. Fuzzy Mamdani

Gunakan Scikit-Fuzzy untuk dua masukan dan satu keluaran. Nilai semuanya dibatasi pada 0–100. H adalah kesehatan tersisa. Bahaya D memakai jarak Manhattan d ke api terdekat dan tambahan asap S sebesar 0, 15 atau 30 untuk tanpa asap, ringan atau tebal.

```text
D = min(100, max(0, 100 − 20 × d) + S)
```

Tanpa api, komponen jarak bernilai nol. Jarak Manhattan dapat menilai api di balik tembok terlalu dekat. Efek ini perlu dicatat saat menganalisis perbedaan antara bahaya dan akses nyata.

| Variabel | Trapesium [0,0,20,50] | Segitiga [20,50,80] | Trapesium [50,80,100,100] |
|---|---|---|---|
| H | Kritis | Sedang | Sehat |
| D | Rendah | Sedang | Tinggi |
| P | Rendah | Sedang | Tinggi |

Setiap sel tabel berikut adalah keluaran P untuk kombinasi baris H dan kolom D.

| H terhadap D | Rendah | Sedang | Tinggi |
|---|---|---|---|
| Kritis | Tinggi | Tinggi | Tinggi |
| Sedang | Sedang | Sedang | Tinggi |
| Sehat | Rendah | Sedang | Tinggi |

Ambil minimum derajat keanggotaan H dan D untuk setiap aturan. Potong himpunan keluaran pada nilai tersebut, gabungkan dengan maksimum, kemudian hitung titik berat luas gabungan (centroid). Urutkan skor sebelum pembulatan.

**Contoh keputusan.** Dalam mode uji, sisakan korban 4 dan 5 yang berjarak sama dari E. Keduanya memiliki H = 90. Dengan D = 10, hanya aturan sehat dan bahaya rendah yang aktif penuh. Centroid himpunan rendah sekitar 18,57. Dengan D = 90, centroid tinggi sekitar 81,43. Menukar kedua masukan bahaya harus membalik tujuan pertama tanpa mengubah grid.

## 6. Rencana verifikasi

| Uji | Awal → tujuan | Hal yang diperiksa |
|---|---|---|
| P1 | (12,12) → (4,4) | Rute lintas ruang |
| P2 | (12,12) → (20,20) | Urutan tetangga pada jalur setara |
| P3 | (4,12) → (20,12) | Koridor lurus antarstasiun |
| P4 | (9,10) → (15,10) | Perbedaan biaya pada lima sel basah |
| P5 | (12,4) → (12,20) | Pilihan memutar melewati dua baris basah |

P4 memberikan contoh konkret. BFS melewati lima sel basah lalu satu lantai normal, sehingga enam langkah berbiaya 11. A* dapat lewat baris 9 dengan delapan langkah berbiaya 8. Ini prediksi pada peta acuan. Contoh biaya 25 dan 6 di Tahap 1 tetap merupakan ilustrasi terpisah.

- **Pencarian** — Jalankan setiap pasangan 10 kali per algoritma, total 100 pencarian pada peta tetap. Ukur dari inisialisasi pencarian hingga rekonstruksi jalur dengan perf_counter_ns. Keluarkan rendering dan ekspor dari pengukuran. Laporkan rute, langkah, biaya, jumlah simpul yang dikeluarkan secara valid termasuk tujuan, serta rata-rata milidetik.
- **Kasus batas** — Awal sama dengan tujuan memberi jalur satu sel, nol langkah dan nol biaya. Tujuan terisolasi memberi jalur kosong, langkah dan biaya tidak tersedia, serta status tidak terjangkau.
- **Fuzzy** — Uji (H,D) pada (0,100), (20,80), (35,35), (50,50), (80,20) dan (100,0). Nilai H nol hanya untuk pengujian fungsi. Catat skor dan aturan aktif, sertakan grafik tiga fungsi variabel, lalu rekam perubahan tujuan pada contoh korban 4 dan 5.
- **Integrasi** — Saat jeda ubah satu sel di depan robot menjadi tembok kosong dari objek lain. Pastikan revisi peta berubah dan langkah berikut tidak memasuki tembok. Uji juga air nol, baterai tidak cukup, penghentian saat terbakar dan pemulihan keadaan awal.

Perhitungan contoh dan pemeriksaan geometri peta belum merupakan hasil eksperimen aplikasi. Bab III menggunakan data setelah implementasi. Bab IV menilai apakah penghematan biaya A* sepadan dengan tambahan langkah dan waktu dibandingkan BFS.

## Acuan dan bantuan AI

Rancangan mengacu pada modul praktikum BFS, A* dan Fuzzifikasi, panduan Tugas Besar Praktikum Kecerdasan Buatan bagian IV, V, VI dan VIII, serta instruksi asprak mengenai pengerjaan individu, kreativitas dan kemampuan menjelaskan kode. ChatGPT membantu menyusun arsitektur, diagram, contoh peta, pseudocode dan pemeriksaan contoh. Catatan ini menjadi bahan pernyataan bantuan AI dalam laporan.
