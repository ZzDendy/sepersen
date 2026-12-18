# DESIGN.md Sepersen

Keputusan visual yang mengikat. Skill tidak boleh mengubah ini.

Reading this as: aplikasi pendamping harian pribadi, untuk pemakaian malam dan pagi, gaya editorial gelap hangat, dial ENERGY 2 / RHYTHM 3 / MOTION 2.

Rombak 3.0 (2026-12-18) atas permintaan pemilik "rombak design dan isi keseluruhan". Identitas (nama, nada, palet inti, font) dipertahankan, permukaan disederhanakan: tanpa teks bergradasi, tanpa bayangan tebal, tanpa kilau berulang.

Sumber arah: file unduhan pengguna `/home/dendy/Downloads/sepersen.html` + `/home/dendy/Downloads/icon.svg` (ditimpa penuh ke `index.html` + `icon.svg` pada 2026-11-10). Ini arah pemilik, bukan selera agen.

## Identitas
Sepersen, teman harian 1% lebih baik. Nada: lembut, memaafkan, tanpa streak yang menakuti. Bahasa Indonesia, tanpa em dash, tanpa buzzword AI. Motif identitas: orb cincin 6 segmen (satu segmen per hal kecil yang beres) + logo lingkaran progres ungu-peach.

## Palet (gelap, inti ungu + aksen peach + mint)
- Latar `--#15122A` ke `#241B40`: alasan: gelap hangat, cocok malam hari, log dan teks terbaca tanpa silau.
- Teks `--ink #F2EEFB`: alasan: kontras tinggi di atas gelap.
- Teks redup `--mut #B8B1D3`: alasan: teks sekunder tetap lolos baca.
- Peach `--peach #FFB48F`: alasan: satu-satunya aksen hangat untuk tombol utama, segmen orb aktif, dan progres timer.
- Mint `--mint #8FE0C0`: alasan: status selesai dan centang makan.
- Garis `--line rgba(255,255,255,.13)`, kaca `--glass rgba(255,255,255,.06)`: alasan: pemisah panel tanpa bayangan berat.

## Tipografi
- Judul dan angka: Bricolage Grotesque 600/700 (display berkarakter, dewasa). Alasan: hierarki jelas tanpa ukuran raksasa.
- Isi: Figtree 400/500/600 (sans bersih, terbaca di HP kecil malam hari). Alasan: bukaan huruf lega, bobot medium tidak tipis.
- Judul H1 clamp 34-42px spasi -0.025em, H2 21px. Angka orb 68px, timer 60px tabular-nums.

## Bentuk dan elevasi
- Panel rata radius 28px dengan garis 1px. Alasan: bidang terbaca dari warna, bukan bayangan.
- Tombol pil penuh. Alasan: target jempol 48px ke atas, konsisten di semua layar.
- Nav kaca blur pil 5 tombol + indikator meluncur. Alasan: tetap terbaca saat scroll, posisi aktif jelas bergerak.
- Cahaya: orb bernapas sekali saat muncul, tanpa cincin putar. Alasan: satu titik fokus per layar, bukan hiasan di mana-mana.
- Tanpa badge di atas judul, tanpa ilustrasi generik, tanpa angka palsu.

## Layout
Mobile only, satu kolom, lebar maks 480px, padding sisi 20px. Bottom nav 5 tujuan: Hari Ini, Jurnal, Bengong, Ingat, Ringkas. Target sentuh min 48px. Header semua layar: judul saja + tanggal kecil. Pengecualian: kalimat ringkasan dinamis, status izin, status tersimpan, dan label angka tetap ada karena itu isi.

## Motion (MOTION 2, transform dan opacity)
- Masuk layar: tiap anak naik + fade bertahap 75ms. Alasan: menuntun mata dari atas ke bawah.
- Orb: segmen menyala bertahap, jumlah segmen ikut kebiasaan aktif. Alasan: kemajuan terasa hidup, bukan statis, dan bisa penuh.
- Tombol: pegas tekan. Alasan: umpan balik jempol tanpa animasi berulang.
- Gelas air: terisi berurutan. Alasan: momen minum dirayakan.
- Grafik: batang tumbuh 900ms bertahap. Alasan: rekap terbaca tanpa kaget.
- Semua mati total saat prefers-reduced-motion.

## Fokus hangat tanpa kotak biru
- Tap highlight transparan di semua benda. Alasan: kilau abu biru bawaan Chrome hilang total.
- Outline hanya muncul saat keyboard (focus-visible), 3px peach. Alasan: klik bersih, keyboard tetap tahu posisi.

## Layar sambutan izin awal
- Satu sheet bawah saat buka pertama: 2 kartu izin opsional (notifikasi + getar), boleh lewati semua. Alasan: izin diminta sekali di depan dengan bahasa lembut.
- Tidak ada izin lokasi, kamera, kontak, atau file. Kartu pasang ke layar utama dibuang karena distribusi sekarang APK.

## Pengingat asli (khusus APK)
- WebView tidak punya Web Notification API, jadi status dan pengingat memakai jembatan `NotifikasiAndroid` bila ada: kabar, izinNotifikasi, mintaIzin, getar. Di browser biasa jatuh ke Web Notification. Alasan: tanpa ini layar Ingat menulis "browser belum mendukung" padahal APK-nya sanggup.
- Jadwal makan (pagi, siang, malam) didaftarkan ke `JadwalMakan` tiap simpan pengaturan, tiap buka aplikasi, dan tiap 10 menit. Alarm inexact harian dijadwal ulang tiap berbunyi dan tiap HP dinyalakan. Alasan: pengingat bunyi walau aplikasi ditutup.
- Saat jembatan ada, JS hanya menampilkan toast; notifikasi sistem dari alarm OS. Alasan: satu kabar, bukan dua.

## Terasa aplikasi, bukan web
- Tanpa efek pantul (overscroll-behavior none), tanpa scrollbar, teks UI tidak bisa diseleksi, input tetap bisa.
- Wrapper: overScrollMode never, scrollbar disembunyikan, sorot fokus default dimatikan, haptic feedback nyala, status bar, navigation bar, dan splash Android 12+ #15122A.
- Layar galat memakai ikon dan nama aplikasi sendiri, tanpa URL dan tanpa tombol buka browser. Alasan: layar gagal pun harus terasa milik aplikasi.
- Service worker didaftarkan dengan network-first, jadi halaman tetap terbuka offline di browser tanpa update tertahan cache lama.
- Alasan: hal hal kecil ini yang membedakan app asli dari halaman web yang dibungkus.

## Struktur berkas
- `index.html` markup, `style.css` tampilan, `logic.js` data murni (skema, migrasi, hitungan), `app.js` perilaku DOM, `logic.test.js` tes `node --test`. Alasan: logika data bisa diuji tanpa browser.
- Service worker network-first untuk aset sendiri, cache saat offline. Alasan: update CSS/JS tidak ketahan cache lama.

## Layar
1. Hari Ini: sapa + tanggal, orb (5 inti + ritual aktif), win 1%, mood, makan, air gelas, ritual pagi dan malam yang bisa ditambah/diubah, ide kilat, niat, jalan pintas.
2. Jurnal: 3 prompt, riwayat 10 terakhir, status kosong jujur.
3. Bengong: 3 mode timer (Bengong 10, Fokus 15, Rem 10) + cincin progres.
4. Ingat: jam makan, target air, tombol izin notifikasi.
5. Ringkasan: rekap 7 hari dari data lokal. Hitung win, jurnal, gelas air, ritual, menit bengong dan fokus. Grafik air, peta 28 hari, daftar win + pips per hari. Tanpa streak, tanpa cloud, tanpa angka palsu.
- Penyimpanan lokal kunci `sepersen:v3`, skema berversi dengan migrasi otomatis dari `sepersen:v2` (dan normalisasi data yang rusak). `sepersen:v2` dibiarkan utuh sebagai jaring pengaman.

## Optimasi HP kentang (tanpa ubah tampilan)
- Latar tidak lagi bergerak (drift 30 detik dimatikan). Alasan: transform viewport tiap frame bikin scroll patah.
- Noise tanpa blend overlay + opacity diturunkan. Alasan: mix-blend memaksa repaint tiap frame.
- Cincin putar orb dimatikan total, napas orb sekali saat muncul. Alasan: 2 loop infinite nonstop paling berat di layar utama.
- Kilau tombol dimatikan, riak sentuh dimatikan. Alasan: animasi tiap ketuk menumpuk saat scroll cepat.
- Nav tanpa backdrop-blur (solid 0.94). Alasan: blur tiap frame saat scroll paling mahal di HP.
- Halo timer statis saat jalan (tanpa loop). Cincin progres tetap jalan karena itu isi. Alasan: loop 4 detik + drop-shadow bikin timer patah.
- Cincin timer tanpa drop-shadow, orb tanpa glow, angka tanpa text-shadow. Alasan: filter bayangan tiap frame mahal di GPU HP.
- Grafik 600ms + jeda 50ms, breakpoint 380px. Alasan: tetap hidup tapi selesai cepat.

## Ide Kilat + Niat pengingat
- Ide Kilat: kolom 1 baris + Catat, daftar terbaru di atas. Tiap ide punya Beres (pindah jadi win hari ini lalu ide dihapus), Jadi niat (isi kolom niat + fokus jam), dan Hapus. Maks 50 ide. Alasan: ide lewat tidak hilang, satu ketuk jadi win atau alarm tanpa ketik ulang.
- Niat: mau apa + jam + Sekali saja/Tiap hari + Pasang pengingat. Daftar tampil jam + ulang + status bunyi + Hapus. Alasan: niat seperti masak nasi habis solat jadi alarm beneran.
- Sekali saja pakai `setAndAllowWhileIdle` (inexact, tanpa izin exact) dan dihapus setelah bunyi; tiap hari pakai inexact harian + dijadwal ulang tiap berbunyi dan reboot. Alasan: tetap bunyi di Android 13+ tanpa izin khusus, dan tidak dobel setelah reboot.
- Fix pindah win: sempat tidak tampil karena home() tidak dipanggil; sekarang panggil home() + ide ikut terhapus agar tidak dobel.

## Milik pemakai: ritual, hari berat, cadangan
- Ritual bisa diganti: tiap baris punya tombol Ubah, isi nama baru atau kosongkan untuk mematikan. Kosong = baris redup, kotak mati, tidak dihitung di orb. Alasan: ritual tetap bukan cocok untuk semua orang, jadi pemilik app yang menentukan.
- Mode hari berat: pilih Lelah atau Berat, Beranda menyusut jadi win, makan, air saja; ritual, ide, niat menunggu. Muncul satu win lama sebagai pengingat. Alasan: hari berat butuh lebih sedikit, bukan lebih banyak.
- Cadangan: tombol Ekspor data (JSON ke Unduhan; di APK lewat jembatan unduh, di browser lewat unduhan biasa) dan Impor data (pilih berkas, ganti semua data). Alasan: data cuma di localStorage, hilang kalau cache dibersihkan atau ganti HP.

## Pembaruan 3.0 (2026-12-18)
- Orb dinamis: total segmen = 5 hal inti (win, 3 makan, air) + jumlah ritual aktif. Sebelumnya kaku 11 sehingga tidak pernah penuh saat ritual dimatikan. Mode hari berat menyusut ke 5.
- Ritual bisa ditambah sendiri (maks 10), diubah, dan dihapus lewat editor bawah. Hapus minta konfirmasi karena centang lamanya ikut hilang.
- Timer bengong/fokus/rem menyimpan sisa waktu, jadi tetap jalan saat pindah tab dan pulih setelah aplikasi ditutup (selama masih berjalan dihitung, kalau sudah lewat dihitung selesai).
- Nav bawah jadi indikator pil meluncur per tab, bukan titik. Back Android lewat `window.kembali()`: tutup editor, tutup sambutan, atau balik ke Hari Ini.
- Form tidak lagi ter-reset saat render ulang (win, jurnal tetap di tempatnya saat difokus).
- Uji: `node --test logic.test.js` (12 tes) + alur browser Playwright (migrasi v2, hari berat, ekspor/impor, timer pulih, target sentuh 44px, tanpa error konsol).
