# Yunamu Coffee — QR Table Ordering & Kitchen Management Web App

Aplikasi web pemesanan mandiri dari meja (*QR Table Ordering*) bergaya Mie Gacoan yang dirancang khusus untuk **Yunamu Coffee** (`@yunamu.coffee`, Jl. Terong 34, Lodaya, Bandung).

## Fitur Utama

1. **Halaman Pelanggan (`/m/[token]`) — Mobile-First**
   - Deteksi otomatis nomor meja & area (`Indoor`, `Outdoor`, `Smoking`, `VIP`) + pilihan *Dine-In* / *Takeaway*.
   - 50 menu lengkap lintas 8 kategori (`Coffee`, `Manual Brew`, `Non Coffee`, `Mocktail`, `Main Course`, `Rice Bowl`, `Pasta`, `Light Meal`) lengkap dengan badge **Signature** & **Pedas**.
   - Kustomisasi varian & add-ons (*Hot/Iced*, *Sugar/Ice Level*, *Sop Iga/Buntut*, *Mie Goreng/Rebus 10k/15k*, *French Fries Regular/Large 20k/26k*, catatan khusus).
   - Kalkulasi transparan pajak restoran PB1 10% (`*NOT INCLUDE TAXES*`).
   - 2 Metode Pembayaran: **QRIS Instant (Mode Simulasi)** & **Bayar di Kasir**.

2. **Live Order Tracking & Struk Digital PDF (`/order/[code]`)**
   - Update status real-time (SSE) tanpa refresh: `Pesanan Diterima` -> `Sedang Dibuat` -> `Siap Diantar` -> `Selesai`.
   - Progres per item terpisah antara **Bar** dan **Kitchen**.
   - Struk digital siap simpan sebagai **PDF** + salin ringkasan teks.

3. **Dashboard Admin, Kasir, Barista & Kitchen (`/admin`)**
   - **Live Orders & KDS**: Notifikasi suara lonceng saat order masuk/lunas, filter per station (`Semua`, `Barista`, `Kitchen`), timer berjalan, klik per item, dan konfirmasi pembayaran kasir.
   - **Menu & Stok**: Toggle *Tersedia / Habis* 1 klik yang langsung tersinkron ke HP pelanggan + CRUD menu lengkap.
   - **Meja & QR Generator**: Tambah meja & unduh kartu QR Table Tent siap cetak (PNG) ber-branding Yunamu Coffee.
   - **Laporan & Analitik**: Ringkasan omzet, pajak PB1, menu terlaris, rekap QRIS vs Kasir, serta Export CSV.
   - **Pengaturan Toko**: Atur jam buka, pajak PB1, service charge, dan toggle metode pembayaran.

## Cara Menjalankan

```bash
cd yunamu-coffee
npm install
npm run dev
```

Buka di browser:
- **Demo Hub (Pilih Meja):** http://localhost:3030
- **Contoh Halaman QR Meja 01:** http://localhost:3030/m/t01-ynm8k2
- **Dashboard Admin & KDS:** http://localhost:3030/admin
