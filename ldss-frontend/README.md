# ldss-frontend (React 19 + TypeScript + Vite + Tailwind v4 + React Router)

```
npm install
cp .env.example .env
npm run dev
```

## Mode data
- `VITE_USE_MOCK=true` (Hari 1–4): semua data dari `src/data/mockLdss.json`; hitungan AHP–SAW sementara di `src/lib/mockEngine.ts`.
  Login admin mock: `admin` / `admin123`. Data hilang saat refresh.
- `VITE_USE_MOCK=false` (Hari 5): semua panggilan lewat `src/lib/apiClient.ts` ke `VITE_API_BASE_URL` (API Next.js). Hapus `mockEngine.ts` setelah integrasi.

## Status kontrak API
Sudah disesuaikan dengan route Fadil (branch `feat/be-db-auth-master`): `/api/auth/login|logout`, `/api/laptops` (+`?all=true`, `/[id]`), `/api/criteria`.
Adapter snake_case <-> model FE ada di `src/lib/adapters.ts`. Pemetaan kriteria: C1 price, C2 ram_gb, C3 cpu_score, C4 storage_gb, C5 gpu_score, C6 battery_wh.

Masih ASUMSI (menunggu route Saka, belum ada di repo):
1. `GET /api/profiles` -> `[{ id, name, versionId, version, cr }]` dan versi aktif beserta 15 pasangan (untuk form UI-10).
2. `POST /api/profiles/{id}/versions` body `{ pairs, activate }`; `activate:false` hanya menghitung.
3. `POST /api/recommendations` -> `Snapshot` lengkap (ada `id`, juga saat `NO_ALTERNATIVE`); `GET /api/recommendations/{id}`.
4. Error JSON memakai kunci `error` (FE membaca `error`, lalu `message`).

Belum ada di backend: `GET /api/dashboard/summary` (FE sementara menghitung jumlah laptop aktif dari katalog).

## Catatan UI-10 (riwayat versi)
`GET /api/profiles/{id}/versions` diasumsikan mengembalikan `{ versions: [{ id, version, ci, cr, active, createdAt, pairs? }] }` (atau array langsung). Tombol "Muat ke form" hanya aktif bila `pairs` ikut dikirim.

## Integrasi Hari 5 (dicocokkan dengan branch feat/be-ahp-saw-engine)
- `POST /api/recommendations` wajib `{ budget, profileId }` (profileId dari `GET /api/profiles`). Respons berupa Snapshot; jika tanpa `id` (hasil kosong), FE menyimpannya sementara di memori (`local-...`).
- `GET /api/recommendations/{id}` mengembalikan item beserta `sources`; UI-04 memakainya.
- `POST /api/profiles/{id}/versions` `{ pairs, activate }`. Tombol "Hitung bobot & CR" memakai `activate:false`; belum ada route GET riwayat versi, jadi tabel riwayat kosong di mode API.
- Profil pertama dibuat lewat panel "Buat profil baru" (`POST /api/profiles { name }`) di halaman Admin → Profil AHP.
