# FireMind | Konsep dan spesifikasi sistem

**Tahap 1 · Bahan Bab I dan Bab II laporan praktikum Kecerdasan Buatan**

Judul karya — Implementasi BFS, A* dan Logika Fuzzy pada Simulasi Robot Pemadam Kebakaran Otonom untuk Evakuasi Korban

## 1. Masalah dan tujuan

Lorong terpendek menuju korban dapat dipenuhi asap. Sementara itu, korban yang lebih jauh mungkin lebih terancam. FireMind memisahkan dua keputusan tersebut. Fuzzy menentukan siapa yang perlu ditolong lebih dahulu. BFS atau A* menentukan jalur menuju target yang sama.

Tujuan eksperimen adalah membandingkan jumlah langkah dan biaya kedua metode pencarian, lalu menguji apakah perubahan kondisi korban mengubah urutan evakuasi. Semua nilai bahaya dan kesehatan merupakan asumsi simulasi pendidikan. Model ini tidak digunakan untuk operasi kebakaran nyata.

## 2. Lingkungan awal

| Komponen | Spesifikasi |
|---|---|
| Peta | Grid 25 × 25, gerak empat arah, tembok permanen |
| Agen | Satu robot mulai di zona evakuasi, kapasitas satu korban |
| Target | Delapan korban, tiga sumber api awal, dua stasiun pengisian |
| Biaya masuk sel | Lantai normal 1, basah 2, asap ringan 3, asap tebal 5, dekat api 8. Ambil nilai tertinggi jika bertumpuk |
| Penghalang | Tembok dan api aktif tidak dapat dilalui |
| Sumber daya | Baterai 100 unit dan air 100 unit. Satu langkah memakai 1 unit baterai, satu pemadaman memakai 10 unit air |
| Waktu | Satu aksi per detik simulasi, satu gelombang api setiap 3 detik, batas misi 600 detik |

Peta, posisi objek, biaya, interval dan kapasitas dapat diubah melalui JSON tanpa mengedit kode. Editor menolak posisi awal bertumpuk, objek di luar peta dan korban yang sejak awal terisolasi. Angka awal dapat dikalibrasi setelah uji coba.

## 3. Tiga metode

### BFS — sebaran api dan jalur pembanding

Gunakan antrean FIFO dan penanda kunjungan. Untuk pencarian jalur, simpan induk setiap sel agar rute dengan langkah paling sedikit dapat direkonstruksi. Untuk api, gunakan antrean terpisah berisi semua sumber aktif. Proses hanya satu lapisan per interval. Api tidak melewati tembok. Zona evakuasi dan stasiun terlindungi. Sel yang dipadamkan menjadi basah dan tidak terbakar kembali selama misi. Api yang padam dikeluarkan dari antrean.

### A* — jalur dengan biaya minimum

Gunakan antrean prioritas dengan f(n) = g(n) + h(n). Nilai g menjumlahkan biaya masuk sel sejak awal. Nilai h adalah jarak Manhattan ke tujuan dikali biaya langkah minimum. Setiap gerakan hanya dapat mengurangi jarak Manhattan satu unit sehingga h tidak melebihi biaya sisa yang sebenarnya. Jaminan biaya minimum berlaku pada peta yang tetap selama pencarian. Hitung ulang saat biaya atau akses berubah.

### Fuzzy Mamdani — urutan penyelamatan

Kesehatan H, bahaya D dan prioritas P masing-masing berskala 0–100. Bahaya awal dihitung dari jarak Manhattan ke api terdekat d dan tambahan asap S sebesar 0, 15 atau 30 untuk tanpa asap, asap ringan atau tebal. Gunakan D = min(100, max(0, 100 − 20d) + S). Tanpa api, komponen jarak bernilai nol. Pengguna dapat mengganti H dan D secara manual dalam mode uji.

Ketiga variabel memakai trapesium kiri [0, 0, 20, 50], segitiga tengah [20, 50, 80] dan trapesium kanan [50, 80, 100, 100]. Untuk kesehatan, urutannya kritis, sedang, sehat. Untuk bahaya dan prioritas, urutannya rendah, sedang, tinggi.

| Kesehatan / bahaya | Rendah | Sedang | Tinggi |
|---|---|---|---|
| Kritis | Tinggi | Tinggi | Tinggi |
| Sedang | Sedang | Sedang | Tinggi |
| Sehat | Rendah | Sedang | Tinggi |

Terapkan minimum untuk AND dan pemotongan keluaran, maksimum untuk agregasi, lalu centroid untuk skor akhir. Pilih skor tertinggi di antara korban hidup yang dapat dijangkau dan diantar pulang. Jika sama, pilih biaya rute terkecil, lalu ID terkecil.

## 4. Siklus misi

1. Muat konfigurasi dan pilih A* atau BFS. Kedua metode pencarian ditulis sendiri dalam Python. NetworkX hanya boleh digunakan untuk verifikasi.
2. Perbarui api dan asap sesuai jam simulasi. Asap tebal muncul satu sel dari api, asap ringan dua sel melalui lorong. Setiap gelombang mengurangi kesehatan korban yang belum terangkut sebesar 5 di asap tebal atau 2 di asap ringan. Korban di sel terbakar atau dengan H = 0 dinyatakan gugur.
3. Jika membawa korban, antar ke zona evakuasi sebelum memilih target baru. Jika kosong, hitung prioritas fuzzy. Saat akses terputus, padamkan api penghalang dari sel tetangga yang aman. Setelah evakuasi, padamkan sisa api.
4. Sebelum berangkat, periksa kecukupan baterai untuk perjalanan, pengantaran dan akses ke stasiun. Isi ulang jika diperlukan. Jika air kurang dari 10 ketika perlu memadamkan, isi ulang di stasiun. Satu aksi pengisian memulihkan kedua sumber daya.
5. Jalankan satu aksi, catat alasan keputusan dan periksa ulang jalur. Jika sel robot terbakar, robot berhenti beroperasi. Akhiri misi saat semua korban telah ditangani dan api padam, waktu habis, atau tidak ada lagi aksi yang memungkinkan kemajuan.

Misi berhasil penuh jika delapan korban selamat dan api padam, berhasil sebagian jika ada korban selamat tetapi syarat penuh belum tercapai, dan gagal jika tidak ada korban selamat.

## 5. Program dan pengujian

Satu program utama Python Flask menjalankan simulasi. HTML Canvas menampilkan peta, rute dan simpul yang diperiksa. Pengguna dapat menjeda, mengulang, mengganti algoritma, menyunting rintangan serta mengubah masukan fuzzy. Panel menampilkan target, skor, alasan keputusan, air, baterai dan jumlah korban selamat.

| Uji | Kriteria penerimaan |
|---|---|
| Pencarian | Lima pasang titik pada peta beku yang sama untuk kedua metode. Minimal 10 pengulangan per metode per pasangan, tanpa waktu animasi. Catat rute, langkah, biaya, simpul diperiksa dan rata-rata waktu |
| Perbedaan biaya | Uji lorong langsung empat langkah dengan tiga sel berbiaya 8 dan tujuan berbiaya 1. Sediakan jalan memutar enam langkah berbiaya 1 per sel. Biaya teoretis 25 dan 6 menjadi acuan verifikasi |
| Fuzzy | Uji minimal lima pasangan (H,D), termasuk (0,100), (20,80), (50,50), (80,20), (100,0). Tampilkan grafik keanggotaan. H = 0 diuji terpisah dari pemilihan korban hidup |
| Perubahan target | Tetapkan A dan B sehat dengan H = 90. Tukar bahaya (90,10) menjadi (10,90) tanpa mengubah peta. Target pertama diharapkan berpindah dari A ke B |
| Integrasi | Tutup jalur aktif dengan api. Robot harus mengubah rute atau memadamkan penghalang tanpa memasuki api |

Semua angka uji di atas merupakan rancangan atau contoh teoretis. Hasil aktual dicatat setelah program dijalankan.

## Dasar rancangan dan bantuan AI

Acuan internal meliputi panduan Tugas Besar Praktikum Kecerdasan Buatan bagian I–IX, modul BFS, A* dan Fuzzifikasi, serta penjelasan asprak. ChatGPT membantu merumuskan konsep, aturan simulasi dan skenario pengujian. Pernyataan akhir dalam laporan perlu mencakup bantuan yang benar-benar digunakan selama implementasi.

