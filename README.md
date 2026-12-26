# 🚀 HaikalDev Portfolio 3.0 (`haikaldev.my.id`)

Website portofolio pribadi **Haikal Mabrur** (`AnakTentara` / `aten`) yang dibangun dengan estetika **Liquid Glass**, ritme **Fibonacci & Golden Ratio**, dukungan dwibahasa (`ID` / `EN`), serta ekosistem backend Node.js + SQLite dan engine Rust lokal yang berjalan permanen di bawah **PM2** dan **Cloudflare Zero Trust Tunnel**.

- **Website:** https://haikaldev.my.id
- **Backend API:** https://be.haikaldev.my.id
- **Repository:** https://github.com/AnakTentara/Portofolio-2.0

---

## ✨ Fitur Utama

- **Desain Liquid Glass & Responsif**: Tema terang/gelap dengan blur GPU-seimbang, orb latar dinamis, radius konsentris, dan optimasi sentuhan mobile.
- **Animasi & Scroll Halus**: Integrasi **Framer Motion**, **GSAP**, dan **Lenis** dengan kurva *outExpo* yang seragam baik pada halaman utama maupun di dalam modal popup.
- **Dwibahasa (`ID` / `EN`)**: Seluruh navigasi, bio, kartu proyek, modal detail, dan pesan antarmuka dikelola terpusat melalui `src/data/translations.js`.
- **Katalog Proyek & Modal Interaktif**: Filter kategori (`All`, `Web`, `Minecraft`, `Bot`, `Video`), kartu *3D tilt* di desktop, arsip `/more-projects`, dan galeri video YouTube/Shorts.
- **Unduhan & Backend Integrasi**: Halaman `/downloads` terhubung ke backend Express + `node:sqlite` (WAL) untuk pelacakan unduhan, form kontak (Nodemailer), serta jembatan AI engine Rust.
- **SEO Lengkap**: Metadata Open Graph, Twitter Card, `sitemap.xml`, `robots.txt`, dan JSON-LD Structured Data (`Person` & `WebSite`).

---

## 📂 Proyek yang Ditampilkan

| Proyek | Kategori | Status | Tautan |
|---|---|---|---|
| **AI-Haikaru** (WhatsApp AI Assistant) | Bot | Active | [ai.haikaldev.my.id](https://ai.haikaldev.my.id) |
| **School Organization Ecosystem** (PIK-R MANSEKU) | Web | Latest | [pikr-manseku.my.id](https://www.pikr-manseku.my.id/) |
| **OkiruDrink** (Herbal Drink Ordering App) | Web | Prototype | [okirudrink.haikaldev.my.id](https://okirudrink.haikaldev.my.id) |
| **Portfolio Website 2.0** | Web | In Progress | [haikaldev.my.id](https://haikaldev.my.id) |
| **NaturalSMP Minecraft Server** | Minecraft | Archived | [web.naturalsmp.xyz](https://web.naturalsmp.xyz) |
| **First Portfolio Website** | Web | Completed | [v1.haikaldev.my.id](https://v1.haikaldev.my.id) |
| **NaniKore Group Website** | Bot | Active | [group.haikaldev.my.id](https://group.haikaldev.my.id) |

---

## 🛠️ Tech Stack

- **Frontend:** React 18, Vite 4, Tailwind CSS 3, Framer Motion, GSAP, Lenis, React Router 6, Axios, Lucide React
- **Backend (`backend/`):** Node.js, Express 4, `node:sqlite` (WAL mode), Helmet, CORS, Nodemailer, Morgan
- **AI Engine (`backend/bin/`):** Rust (`eh_ai_engine.exe`)
- **Process Manager & Ingress:** PM2 (`ecosystem.local.config.cjs`) + Cloudflare Zero Trust Tunnel

---

## ⚙️ Menjalankan Secara Lokal & Produksi (PM2)

### 1. Development
```bash
# Install dependensi frontend & backend
npm install
npm --prefix backend install

# Jalankan frontend (Vite dev server)
npm run dev

# Jalankan backend API (port 25099)
npm --prefix backend run dev
```

### 2. Production Build & PM2
```bash
# Build frontend ke folder dist/
npm run build

# Jalankan / reload seluruh layanan lokal
pm2 startOrReload ecosystem.local.config.cjs
pm2 save
```

Layanan yang dikelola di `ecosystem.local.config.cjs`:
- `haikaldev-web` → `http://localhost:25108` (`https://haikaldev.my.id`)
- `haikaldev-api` → `http://localhost:25099` (`https://be.haikaldev.my.id`)
- `haikaldev-rust` → `http://127.0.0.1:25101`
- `nanikore-web` → `http://localhost:25110`

*(Layanan terpisah OkiruDrink dijalankan dari `D:\haikaliut\OkiruDrink\ecosystem.config.cjs` pada port `25112` & `25113` → `okirudrink.haikaldev.my.id` dan `api-okirudrink.haikaldev.my.id`.)*

---

## 📁 Struktur Proyek

```text
Portofolio-2.0/
├── backend/                  # Express API, SQLite (node:sqlite), & Rust AI engine
├── images/                   # Aset gambar proyek & ikon (WebP + original)
├── public/                   # robots.txt & sitemap.xml
├── src/
│   ├── components/           # Hero, About, Projects, ProjectModal, UI primitives
│   │   └── pages/            # MoreAbout, MoreProjects, Downloads, 404
│   ├── context/              # LanguageContext & ThemeContext
│   ├── data/                 # translations.js (ID & EN single source)
│   ├── design-system.js      # Token Fibonacci, Typography, Lenis, & IMAGE_DIMS
│   └── index.css             # Variabel CSS Liquid Glass & utility global
├── ecosystem.local.config.cjs
└── CHANGELOG.md
```

---

## 📄 Lisensi

Hak cipta © 2026 **Haikal Mabrur (`HaikalDev`)** — ISC License.
