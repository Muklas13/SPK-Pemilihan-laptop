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

## Kontrak API yang perlu dikonfirmasi (Fadil & Saka)
Bentuk response mengikuti `src/types/api.ts`. Yang saya ASUMSIKAN dan belum ada di Dokumen 03:
1. `GET /api/laptops?all=1` untuk admin (termasuk laptop nonaktif).
2. `POST /api/profiles/{id}/versions` body `{ pairs, activate }`; `activate:false` hanya menghitung (kembalian `AhpResult`).
3. `POST /api/recommendations` mengembalikan `Snapshot` lengkap (termasuk `id`, juga saat `status: "NO_ALTERNATIVE"`).
4. `GET /api/profiles` mengembalikan `[{ id, name, versionId, version, cr }]` untuk profil aktif.
5. Cookie sesi dikirim dengan `credentials: 'include'`, jadi CORS harus `Access-Control-Allow-Credentials: true` dengan origin spesifik.
6. Pesan error JSON berbentuk `{ "message": "..." }`.
