# FireMind · Pengujian dan eksperimen formal

**Tahap 8** · Bahan Bab III dan IV · [Petunjuk proyek](../../README.md) · [Data CSV](data/) · [Grafik PNG](grafik/)

**A\* paling sesuai untuk merencanakan rute di medan berbobot FireMind.** Pada lima pasangan titik tetap, A\* mengurangi jumlah simpul yang diperiksa sebesar **89,75%** dan menurunkan biaya gabungan dari **78 menjadi 74**. Saat rover harus menyelesaikan seluruh misi, kesempatan menjemput dua korban dalam satu perjalanan juga menentukan hasil. Pada peta acuan dengan dua kursi, BFS selesai 16 detik lebih awal.

## Bab III · Hasil pengujian

### 1. Protokol

Eksperimen memakai mesin FireMind Tahap 7 pada revisi [afd1233](https://github.com/KholidHaekal/Kecerdasan-Buatan-BFS-AStar-Fuzzy/commit/afd12335ac6b14907d5d713486544c9d08f7f0db), Windows AMD64 dan Python 3.14.5. Tahap 8 membuka akses ke hasil tiap pengulangan dari [pengukur yang juga digunakan aplikasi](../../experiments/benchmark.py). Implementasi BFS, A\*, Fuzzy, kebijakan rover dan konfigurasi misi tetap sama.

| Pertanyaan | Variabel yang diubah | Yang dijaga tetap |
|---|---|---|
| Metode mana yang menghasilkan rute termurah? | 5 pasangan × 2 metode × 10 pengulangan | [Gedung A](../../config/maps/gedung-a.json) pada detik 0, empat arah, tanpa animasi atau cache rute |
| Apakah skor Fuzzy mengubah gerakan? | 18 kombinasi H dan D, lalu dua kondisi bahaya untuk setiap metode | Posisi awal, bobot, lokasi korban dan kesehatan pada uji gerak |
| Apakah dua kursi membantu? | 2 skenario × 2 metode × 2 kapasitas | Satu misi deterministik per kombinasi, 8 korban, batas 600 detik dan [parameter lain](../../config/settings.json) tetap |

Koordinat (x,y) dihitung dari kiri atas mulai (0,0). Peta 25 × 25 memblokir tembok dan api. Rover membayar biaya **masuk** sel, tanpa biaya titik awal. Lantai biasa bernilai 1 dan lantai basah 2. Asap ringan menaikkan biaya minimal menjadi 3. Pada asap tebal implementasi mengambil nilai maksimum antara biaya dasar, asap tebal (5) dan bahaya dekat api (8), sehingga biaya efektifnya 8.

### 2. Pencarian jalur

Untuk setiap [pasangan titik](../../config/experiments.json), BFS dijalankan 10 kali, diikuti A\* 10 kali. Pengukur `perf_counter_ns` mencakup inisialisasi, pencarian, rekonstruksi dan penjumlahan biaya. Simpul dihitung saat dikeluarkan secara valid dari antrean, termasuk tujuan. Jalur dan urutan pemeriksaan konsisten dalam setiap kelompok. Waktu di bawah dalam milidetik, dengan simpangan baku sampel (SD).

| Kasus | Awal → tujuan | Metode | Langkah | Biaya | Simpul | Rerata ms | Median ms | SD ms |
|---|---|---|---:|---:|---:|---:|---:|---:|
| P1 | (12,12) → (4,4) | BFS | 16 | 17 | 343 | 0,17140 | 0,15930 | 0,02813 |
| P1 | (12,12) → (4,4) | A\* | 16 | 16 | 32 | 0,03835 | 0,03605 | 0,00476 |
| P2 | (12,12) → (20,20) | BFS | 16 | 16 | 350 | 0,15909 | 0,15650 | 0,00832 |
| P2 | (12,12) → (20,20) | A\* | 16 | 16 | 32 | 0,03776 | 0,03660 | 0,00241 |
| P3 | (4,12) → (20,12) | BFS | 16 | 16 | 258 | 0,12875 | 0,12450 | 0,01304 |
| P3 | (4,12) → (20,12) | A\* | 16 | 16 | 17 | 0,02841 | 0,02745 | 0,00268 |
| P4 | (9,10) → (15,10) | BFS | 6 | 11 | 35 | 0,10261 | 0,01785 | 0,26264 |
| P4 | (9,10) → (15,10) | A\* | 8 | 8 | 18 | 0,03380 | 0,02875 | 0,01616 |
| P5 | (12,4) → (12,20) | BFS | 16 | 18 | 253 | 0,11599 | 0,11785 | 0,00787 |
| P5 | (12,4) → (12,20) | A\* | 16 | 18 | 28 | 0,03645 | 0,03570 | 0,00205 |

![Perbandingan langkah, biaya, simpul dan rata-rata waktu per pasangan](grafik/pencarian.png)

Grafik memakai mikrodetik untuk memudahkan pembacaan angka kecil (1 ms = 1.000 µs). [Seluruh 100 rute dan waktu mentah](data/pencarian.csv) memuat setiap koordinat dari awal sampai tujuan. [Ringkasan](data/ringkasan.csv) menyajikan statistik per kelompok.

**P4 memperlihatkan mengapa rute terpendek bisa lebih mahal.** Dari (9,10) menuju (15,10), BFS bergerak ke kanan enam kali. A\* naik satu sel ke baris 9, bergerak ke kanan enam kali, lalu turun satu sel.

| Rute P4 | Perhitungan biaya | Hasil |
|---|---|---:|
| BFS melewati (10,10) sampai (14,10) | 5 sel basah × 2 + 1 lantai biasa | 11 |
| A\* melewati (9,9) sampai (15,9) | 8 lantai biasa × 1 | 8 |

**Kontrol tambahan.** Pada lorong 5 × 2, tiga sel langsung berbiaya 8 dan sel lainnya berbiaya 1. BFS menghasilkan 4 langkah dengan biaya 25, A\* menghasilkan 6 langkah dengan biaya 6. Kedua metode mengembalikan nol langkah dan nol biaya ketika awal sama dengan tujuan, serta jalur kosong dengan biaya tidak tersedia ketika tujuan terisolasi. [Enam hasil kontrol](data/kontrol.csv) dipisahkan dari 100 pengukuran.

### 3. Prioritas Fuzzy Mamdani

[Mesin Fuzzy](../../algorithms/fuzzy.py) menerima kesehatan H dan bahaya D pada rentang 0–100. Kekuatan aturan menggunakan minimum, agregasi menggunakan maksimum, dan centroid menghasilkan skor prioritas P. Nomor aturan dibaca per baris dari kiri ke kanan.

| H terhadap D | Rendah | Sedang | Tinggi |
|---|---|---|---|
| Kritis | R1 tinggi | R2 tinggi | R3 tinggi |
| Sedang | R4 sedang | R5 tinggi | R6 tinggi |
| Sehat | R7 rendah | R8 sedang | R9 tinggi |

![Kurva keanggotaan kesehatan, bahaya dan prioritas pada domain 0 sampai 100](grafik/keanggotaan.png)

Kurva diambil langsung dari larik fungsi keanggotaan yang dipakai program. Sumbu vertikal μ menunjukkan derajat keanggotaan. Bahaya sedang mencapai μ = 1 dari D = 30 hingga 50.

| H | D | Aturan aktif | Skor P |
|---:|---:|---|---:|
| 0 | 0 | R1 | 81,43 |
| 0 | 50 | R2 | 81,43 |
| 0 | 100 | R3 | 81,43 |
| 50 | 0 | R4 | 50,00 |
| 50 | 50 | R5 | 81,43 |
| 50 | 100 | R6 | 81,43 |
| 100 | 0 | R7 | 18,57 |
| 100 | 50 | R8 | 50,00 |
| 100 | 100 | R9 | 81,43 |
| 20 | 80 | R3 | 81,43 |
| 35 | 35 | R2, R5 | 78,53 |
| 80 | 20 | R7, R8 | 36,38 |
| 55 | 20 | R4, R5, R7, R8 | 58,72 |
| 45 | 0 | R1, R4 | 54,41 |
| 25 | 20 | R1, R2, R4, R5 | 70,71 |
| 90 | 10 | R7 | 18,57 |
| 90 | 90 | R9 | 81,43 |
| 35 | 20 | R1, R2, R4, R5 | 63,62 |

[Sebanyak 18 pasangan uji](data/fuzzy.csv) mencakup kesembilan aturan, titik batas dan daerah tumpang tindih. H = 0 hanya menguji fungsi inferensi. Mesin misi mengeluarkan korban yang gugur dari daftar penjemputan.

#### Bukti perubahan rute

Rover berada di (12,12). Korban 4 dan 5 berjarak enam langkah pada koridor yang sama. Seluruh korban diberi H = 90. Enam korban lain tetap berada di peta dengan D = 10. Hanya bahaya korban 4 dan 5 yang ditukar. Kedua metode menghasilkan keputusan berikut.

| D korban 4 | D korban 5 | Skor 4 | Skor 5 | Target dan tujuan | Posisi sesudah 1 detik |
|---:|---:|---:|---:|---|---|
| 90 | 10 | 81,43 | 18,57 | Korban 4 di (6,12) | (11,12) · kiri |
| 10 | 90 | 18,57 | 81,43 | Korban 5 di (18,12) | (13,12) · kanan |

[Empat rekaman keputusan](data/keputusan.csv) memuat jalur yang direncanakan dan posisi sesudah satu aksi. Perubahan prioritas membalik arah gerak pertama tanpa mengubah bobot peta.

### 4. Misi lengkap dan kapasitas angkut

Skenario dinamis mengubah satu sel basah di (2,3) menjadi lantai biasa sehingga api dapat menyebar tiap tiga detik. Satu aksi memakai satu detik simulasi. Kolom **ganda** menghitung penjemputan penumpang kedua, **sisa api** menghitung sel terbakar saat misi berhenti.

| Peta | Mode | Kursi | Selamat | Detik | Langkah | Biaya | Ganda | Sisa api |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Acuan | BFS | 2 | 8/8 | 228 | 207 | 239 | 3 | 0 |
| Acuan | A\* | 2 | 8/8 | 244 | 223 | 254 | 2 | 0 |
| Acuan | BFS | 1 | 8/8 | 289 | 267 | 301 | 0 | 0 |
| Acuan | A\* | 1 | 8/8 | 272 | 251 | 282 | 0 | 0 |
| Dinamis | BFS | 2 | 6/8 | 597 | 475 | 1121 | 2 | 0 |
| Dinamis | A\* | 2 | 6/8 | 587 | 465 | 1051 | 2 | 0 |
| Dinamis | BFS | 1 | 6/8 | 600 | 484 | 1080 | 0 | 6 |
| Dinamis | A\* | 1 | 6/8 | 600 | 478 | 1055 | 0 | 1 |

![Durasi dan biaya delapan misi menurut skenario, metode dan kapasitas](grafik/misi.png)

Garis putus-putus menandai batas 600 detik. Kedua misi dinamis satu kursi berhenti karena waktu habis. Biayanya hanya mencakup pekerjaan yang sudah dijalankan. [Ringkasan misi](data/misi.csv) memuat alasan berhenti, isi ulang, pemadaman dan metode saat bergerak. [Linimasa korban](data/peristiwa.csv) mencatat setiap penjemputan, penyelamatan dan korban gugur.

### 5. Verifikasi

**39 dari 39 tes lulus.** [Tes eksperimen](../../tests/test_formal.py) memeriksa jumlah pengulangan, rata-rata, kontrol, perubahan gerak dan hasil optimum. NetworkX hanya memverifikasi jumlah langkah minimum BFS serta biaya minimum A\* pada lima pasangan. [Tes algoritma](../../tests/test_algorithms.py) juga memeriksa 30 grid acak dengan seed 41.

| Kondisi integrasi | Perilaku yang terverifikasi |
|---|---|
| Tembok atau api disisipkan di depan rover | Revisi peta bertambah dan rover tidak memasuki sel tersebut. Api di sel depan dipadamkan |
| Baterai tersisa 8 unit | Rover mengalihkan tujuan ke stasiun yang dapat dicapai |
| Air dan baterai nol di stasiun | Kedua sumber daya kembali ke 100 setelah satu aksi |
| Gelombang api mencapai posisi rover | Misi berhenti sebelum rover bergerak |
| Misi dimuat ulang | Suntingan peta sebelumnya hilang |

Pengulangan terpisah atas seluruh eksperimen menghasilkan data yang sama pada ketujuh CSV setelah kolom waktu komputasi dikecualikan. Statistik waktu di tabel tetap menggunakan 10 pengukuran pertama tiap kelompok.

## Bab IV · Analisis

### 1. Kapan A\* lebih sesuai daripada BFS?

Jika tiap pasangan dihitung sekali, BFS memakai 70 langkah, biaya 78 dan memeriksa 1.239 simpul. A\* memakai 72 langkah, biaya 74 dan memeriksa 127 simpul. **Biaya turun 5,13% dan pemeriksaan simpul turun 89,75% dengan tambahan dua langkah.** A\* lebih murah pada P1 dan P4, serta setara pada P2, P3 dan P5.

- **P1** menunjukkan dampak urutan tetangga. BFS memeriksa arah atas lebih dulu dan melewati lantai basah (12,10). A\* bergerak ke kiri lebih dulu dan menghindarinya dengan panjang jalur yang sama.
- **P4** menunjukkan kompromi waktu perjalanan dan biaya. Memutar menurunkan biaya 27,27%, tetapi menambah dua detik gerak. Bila api akan segera tiba, dua detik dapat menentukan kelayakan rute.
- **P5** menunjukkan batas manfaat penghindaran medan. Rute lurus melewati dua sel basah. Untuk menghindari keduanya, rover perlu bergeser setidaknya tiga kolom dan kembali lagi. Enam langkah tambahan lebih mahal daripada dua unit biaya ekstra pada jalur lurus.

BFS cocok untuk langkah minimum pada gerak berdurasi sama dan untuk memodelkan gelombang api. A\* cocok untuk bobot yang bervariasi. Heuristik Manhattan dikali biaya langkah minimum bersifat *admissible* karena satu gerakan hanya bisa mengurangi jarak Manhattan sebesar satu dan selalu membayar sedikitnya biaya minimum. Tembok dapat memperpanjang rute. Fuzzy memilih target tanpa mengubah bobot. Jaminan biaya minimum berlaku pada peta tetap untuk satu pasangan.

### 2. Seberapa kuat bukti waktunya?

Rerata 50 pengukuran per metode adalah 0,135568 ms untuk BFS dan 0,034954 ms untuk A\*. Pada P4, ulangan BFS ke-9 memerlukan **0,850 ms**, sedangkan sembilan lainnya berada dalam rentang 0,0166–0,0303 ms. Semua sampel dipertahankan. Median BFS pada P4 justru lebih kecil daripada median A\*. Urutan pengukuran tetap, beban sistem tidak dikendalikan dan sampel berasal dari satu komputer. Karena itu, hasil waktu ini bersifat deskriptif. Jumlah simpul lebih konsisten untuk menjelaskan perbedaan kerja kedua algoritma.

### 3. Apa pengaruh Fuzzy terhadap tindakan?

Dengan D = 20, skor korban berkesehatan 25 mencapai 70,71 dan turun menjadi 58,72 saat kesehatan 55. Pada H = 90, menaikkan D dari 10 ke 90 menaikkan skor dari 18,57 ke 81,43 dan mengubah arah gerak. Beberapa masukan menghasilkan skor yang sama karena konsekuen aturannya sama. Mesin mengurutkan skor seri menurut biaya rute lalu ID. Kelayakan perjalanan pulang, baterai dan ancaman api tetap dapat mengubah aksi. Skor ini hanya menyatakan prioritas dalam simulasi.

### 4. Mengapa hasil misi berbeda dari hasil pencarian?

Pada peta acuan, kedua metode menjemput korban 8 pada detik 17 dan korban 5 pada detik 28. Keduanya tiba di zona evakuasi dan diturunkan pada detik 35 dan 36. BFS juga menjemput korban 2 saat membawa korban 1. Secara keseluruhan BFS menyelesaikan lima perjalanan dan A\* enam. Dibanding satu kursi, dua kursi menghemat **61 detik untuk BFS** dan **28 detik untuk A\***.

Pada peta dinamis dengan dua kursi, A\* selesai 10 detik lebih awal dan menghabiskan 70 unit biaya lebih sedikit daripada BFS. Keduanya menyelamatkan enam korban dan memadamkan seluruh api. Korban 1 gugur pada detik 12, sebelum rover yang perlu sedikitnya 16 langkah dari titik awal dapat tiba langsung. Korban 2 gugur pada detik 36 untuk A\* dan 42 untuk BFS. Dua kursi membantu menyelesaikan pemadaman, tetapi tidak menambah korban selamat pada skenario ini.

**Rekomendasi.** Gunakan A\* sebagai perencana utama untuk biaya medan dan pertahankan BFS untuk penyebaran api serta pencarian alternatif ketika rute termurah terlambat. Pencatatan gerak menunjukkan bahwa mode A\* tidak memerlukan langkah pengganti BFS dalam empat misi ini. Uji berikutnya dapat memvariasikan lokasi sumber api dan interval penyebaran. Satu gedung dan dua kondisi awal belum cukup untuk menyimpulkan bahwa satu mode unggul di semua peta.

## Reproduksi dan acuan

Setelah mengikuti [pemasangan proyek](../../README.md), jalankan dari akar repositori.

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
.\.venv\Scripts\python.exe -m experiments.formal
```

[Skrip eksperimen](../../experiments/formal.py) menulis tujuh CSV dan [tiga grafik](../../experiments/plots.py) ke `build/eksperimen/` agar bukti di folder ini tetap utuh. Gunakan konfigurasi bawaan. Waktu komputasi akan bervariasi. Aplikasi Flask tidak perlu aktif.

Acuan praktikum meliputi *Breadth First Search (BFS)*, *Algoritma A\**, *Fuzzifikasi*, panduan *Tugas Besar Praktikum Kecerdasan Buatan* bagian IV–VIII dan penjelasan asprak tentang pengerjaan individu serta pencantuman sumber. Rancangan awal tersedia di [Tahap 1](../01-spesifikasi-firemind.md) dan [Tahap 2](../02-perancangan-sistem-firemind.md). Pengujian memakai aturan operasional Tahap 7, termasuk kapasitas dua kursi dan kurva bahaya yang diperbarui.

**Bantuan AI.** ChatGPT melalui Codex membantu menyusun dan menjalankan skrip eksperimen, membuat grafik, memeriksa hasil, serta menyusun analisis. Data berasal dari eksekusi kode Python FireMind.
