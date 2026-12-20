// Satu-satunya pintu FE ke data. VITE_USE_MOCK=true -> mockLdss.json; false -> API Next.js (Hari 5).
// Laptop, kriteria, dan auth sudah disesuaikan dengan route Fadil (branch feat/be-db-auth-master).
// Profil dan rekomendasi (Saka): sudah dicocokkan dengan route di branch feat/be-ahp-saw-engine.
import mock from '../data/mockLdss.json'
import type { AhpResult, Criterion, DashboardSummary, Laptop, LaptopInput, PairInput, Profile, ProfileVersion, Snapshot } from '../types/api'
import { calculateAHP, calculateSAW } from './mockEngine'
import { fromApiCriterion, fromApiLaptop, toAhpResult, toApiColumns, toApiCriterion, toApiSources, type ApiCriterion, type ApiLaptop } from './adapters'

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'
const BASE = import.meta.env.VITE_API_BASE_URL ?? ''

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(BASE + path, {
      credentials: 'include', ...init,
      headers: { // tanpa token & tanpa body = tanpa preflight CORS (permintaan publik tetap sederhana)
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(sessionStorage.getItem('ldss_admin_token') ? { Authorization: `Bearer ${sessionStorage.getItem('ldss_admin_token')}` } : {}),
        ...init?.headers,
      },
    })
  } catch { // jaringan putus, server mati, atau diblokir CORS
    throw new ApiError(0, `Tidak bisa terhubung ke server (${BASE || 'alamat API belum diisi'}). Pastikan backend sedang jalan dan mengizinkan alamat frontend ini (CORS).`)
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    if (res.status === 401 && !path.includes('/auth/login')) { // sesi habis -> paksa login ulang
      clearAdminSession() // token ditolak atau kedaluwarsa: hapus sesi dan token
      if (location.pathname.startsWith('/admin') && !location.pathname.startsWith('/admin/login')) location.assign('/admin/login')
    }
    throw new ApiError(res.status, body.error ?? body.message ?? 'Permintaan gagal. Coba lagi sebentar lagi.', body)
  }
  return res.json() as Promise<T>
}
const listLaptops = async (all: boolean): Promise<Laptop[]> =>
  (await http<{ laptops: ApiLaptop[] }>(`/api/laptops${all ? '?all=true' : ''}`)).laptops.map(fromApiLaptop)
export class ApiError extends Error { constructor(public status: number, msg: string, public body?: Record<string, unknown>) { super(msg) } }
const delay = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 150))

// ---- state mock (hilang saat refresh) ----
let laptops = mock.laptops as Laptop[]
let criteria = mock.criteria as Criterion[]
let profilePairs = mock.profile.pairs as PairInput[]
let profileVersion = 1
let profileVersions: ProfileVersion[] = (() => { const r = calculateAHP(profilePairs); return [{ id: 1, version: 1, ci: r.ci, cr: r.cr, active: true, createdAt: '2026-12-08', pairs: profilePairs }] })()
const listProfiles = async (): Promise<Profile[]> => {
  const r = await http<Profile[] | { profiles?: Profile[] }>('/api/profiles')
  return Array.isArray(r) ? r : r.profiles ?? []
}
const PROFILE_KEY = 'ldss_profile_id'
const CREATED_KEY = 'ldss_created_profiles'
const createdProfiles = (): { id: number; name: string }[] => { try { return JSON.parse(sessionStorage.getItem(CREATED_KEY) ?? '[]') } catch { return [] } }
const selectedProfileId = () => { const n = Number(sessionStorage.getItem(PROFILE_KEY)); return n > 0 ? n : null }
const realProfileId = async (): Promise<number> => { // profil yang dipilih admin; jika belum memilih, profil aktif pertama
  const saved = selectedProfileId(); if (saved) return saved
  const p = await listProfiles(); if (p.length) return p[0].id
  throw new ApiError(404, 'Belum ada profil. Buat profil dulu di bagian "Buat profil baru".')
}
const snapshots = new Map<string, Snapshot>()
const SESSION_KEY = 'ldss_admin'
const TOKEN_KEY = 'ldss_admin_token' // Bearer token (cadangan saat cookie lintas domain diblokir browser)
const clearAdminSession = () => { sessionStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(TOKEN_KEY) }

export const isAdminSession = () => sessionStorage.getItem(SESSION_KEY) === '1'

export const api = {
  // ---------- publik ----------
  async getLaptops(): Promise<Laptop[]> {
    return USE_MOCK ? delay(laptops.filter((l) => l.active)) : listLaptops(false)
  },
  async getProfiles(): Promise<Profile[]> {
    if (!USE_MOCK) return listProfiles()
    const r = calculateAHP(profilePairs)
    return delay([{ id: mock.profile.id, name: mock.profile.name, versionId: profileVersion, version: profileVersion, cr: r.cr }])
  },
  async recommend(budget: number, profileId: number): Promise<Snapshot> {
    if (!USE_MOCK) {
      const snap = await http<Snapshot>('/api/recommendations', { method: 'POST', body: JSON.stringify({ budget, profileId }) })
      const withId = snap.id ? snap : { ...snap, id: `local-${crypto.randomUUID()}` } // hasil kosong mungkin tidak disimpan server
      snapshots.set(withId.id, withId)
      return withId
    }
    const ahp = calculateAHP(profilePairs)
    if (!ahp.isValid) throw new ApiError(409, 'Profil aktif tidak konsisten (CR > 0,10).')
    const out = calculateSAW(budget, ahp.weights, laptops)
    const snap: Snapshot = {
      id: crypto.randomUUID(), budget, profileName: mock.profile.name, profileVersion, conversionVersion: 'v1.0',
      createdAt: new Date().toISOString(), weights: ahp.weights, status: out.status, items: out.items,
    }
    snapshots.set(snap.id, snap)
    return delay(snap)
  },
  async getSnapshot(id: string): Promise<Snapshot> {
    if (!USE_MOCK && !id.startsWith('local-')) return http(`/api/recommendations/${id}`)
    const s = snapshots.get(id)
    if (!s) throw new ApiError(404, 'Hasil tidak ditemukan. Hitung rekomendasi lagi.')
    return delay(s)
  },
  // ---------- admin ----------
  async login(username: string, password: string): Promise<void> {
    if (!USE_MOCK) {
      clearAdminSession() // buang token lama sebelum mencoba masuk
      const r = await http<{ token?: string }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) })
      if (r.token) sessionStorage.setItem(TOKEN_KEY, r.token) // Authorization: Bearer dipakai di semua permintaan berikutnya
      sessionStorage.setItem(SESSION_KEY, '1'); return
    }
    if (username === 'admin' && password === 'admin123') { sessionStorage.setItem(SESSION_KEY, '1'); return delay(undefined) }
    throw new ApiError(401, 'Username atau password salah.') // pesan umum (FR-01)
  },
  async logout(): Promise<void> {
    if (!USE_MOCK) await http('/api/auth/logout', { method: 'POST' }).catch(() => {})
    clearAdminSession()
  },
  async getSummary(): Promise<DashboardSummary> {
    if (!USE_MOCK) {
      try { return await http<DashboardSummary>('/api/dashboard/summary') } catch (e) {
        // endpoint belum ada di backend -> hitung jumlah laptop aktif dari katalog; profil valid belum diketahui
        if (e instanceof ApiError && e.status === 404) return { activeLaptops: (await listLaptops(false)).length, validProfiles: null }
        throw e
      }
    }
    return delay({ activeLaptops: laptops.filter((l) => l.active).length, validProfiles: calculateAHP(profilePairs).isValid ? 1 : 0 })
  },
  async getAllLaptops(): Promise<Laptop[]> { // admin: termasuk nonaktif (?all=true)
    return USE_MOCK ? delay([...laptops]) : listLaptops(true)
  },
  async saveLaptop(input: LaptopInput, id?: string | number): Promise<Laptop> {
    if (!USE_MOCK) {
      // PUT hanya mengubah kolom laptops (sumber belum didukung API), POST mengirim sumber sekalian
      const body = id ? toApiColumns(input) : { ...toApiColumns(input), sources: toApiSources(input.sources) }
      const r = await http<{ laptop: ApiLaptop }>(id ? `/api/laptops/${id}` : '/api/laptops', { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) })
      return fromApiLaptop(r.laptop)
    }
    if (laptops.some((l) => l.sku === input.sku && l.id !== id)) throw new ApiError(409, 'SKU laptop sudah terdaftar (duplikat)')
    if (id) { laptops = laptops.map((l) => (l.id === id ? { ...input, id, sources: l.sources } : l)); return delay(laptops.find((l) => l.id === id)!) }
    const nl = { ...input, id: `N${Date.now()}` }; laptops = [...laptops, nl]; return delay(nl)
  },
  async setLaptopActive(id: string | number, active: boolean): Promise<void> {
    if (!USE_MOCK) { await http(`/api/laptops/${id}`, { method: 'PATCH', body: JSON.stringify({ active }) }); return }
    laptops = laptops.map((l) => (l.id === id ? { ...l, active } : l)); return delay(undefined)
  },
  async getCriteria(): Promise<Criterion[]> {
    return USE_MOCK ? delay(criteria) : (await http<{ criteria: ApiCriterion[] }>('/api/criteria')).criteria.map(fromApiCriterion)
  },
  async saveCriteria(next: Criterion[]): Promise<void> {
    if (!USE_MOCK) { // API mengubah satu kriteria per request
      await Promise.all(next.map((c) => http('/api/criteria', { method: 'PUT', body: JSON.stringify(toApiCriterion(c)) }))); return
    }
    criteria = next; return delay(undefined)
  },
  isMock: USE_MOCK,
  getSelectedProfileId: selectedProfileId,
  selectProfile(id: number) { sessionStorage.setItem(PROFILE_KEY, String(id)) },
  async listEditableProfiles(): Promise<{ id: number; name: string }[]> { // profil aktif dari API + profil yang dibuat di sesi ini (belum punya versi aktif)
    const active = USE_MOCK ? [] : (await listProfiles()).map((p) => ({ id: p.id, name: p.name }))
    const extra = createdProfiles().filter((c) => !active.some((a) => a.id === c.id))
    return [...active, ...extra]
  },
  async createProfile(name: string): Promise<Profile> { // POST /api/profiles { name } -> { profile }
    if (USE_MOCK) throw new ApiError(400, 'Mode mock hanya punya satu profil.')
    const r = await http<{ profile: { id: number; name: string } }>('/api/profiles', { method: 'POST', body: JSON.stringify({ name }) })
    sessionStorage.setItem(PROFILE_KEY, String(r.profile.id)) // profil baru langsung menjadi profil yang diedit
    sessionStorage.setItem(CREATED_KEY, JSON.stringify([...createdProfiles().filter((x) => x.id !== r.profile.id), { id: r.profile.id, name: r.profile.name }]))
    return { id: r.profile.id, name: r.profile.name, versionId: 0, version: 0, cr: 0 }
  },
  async getProfileVersions(): Promise<ProfileVersion[]> { // route GET riwayat versi belum ada di backend (hanya POST) -> daftar kosong
    if (!USE_MOCK) {
      try {
        const r = await http<{ versions?: ProfileVersion[] } | ProfileVersion[]>(`/api/profiles/${await realProfileId()}/versions`)
        return Array.isArray(r) ? r : r.versions ?? []
      } catch (e) { if (e instanceof ApiError && [404, 405].includes(e.status)) return []; throw e }
    }
    return delay([...profileVersions].sort((a, b) => b.version - a.version))
  },
  async getActivePairs(): Promise<PairInput[]> { // dipakai sebagai nilai awal form; bila API tidak mengirim pasangan, pakai fixture
    const active = (await api.getProfileVersions().catch(() => [] as ProfileVersion[])).find((v) => v.active)
    return active?.pairs ?? (mock.profile.pairs as PairInput[])
  },
  async calculateProfile(pairs: PairInput[]): Promise<AhpResult> { // hitung tanpa aktivasi
    // ASUMSI: POST /api/profiles/{id}/versions { pairs, activate:false } -> AhpResult
    if (!USE_MOCK) {
      try { return toAhpResult(await http(`/api/profiles/${await realProfileId()}/versions`, { method: 'POST', body: JSON.stringify({ pairs, activate: false }) })) }
      catch (e) { if (e instanceof ApiError && e.body && 'cr' in e.body) return toAhpResult(e.body); throw e } // CR tinggi: tetap tampilkan angkanya
    }
    return delay(calculateAHP(pairs))
  },
  async activateProfile(pairs: PairInput[]): Promise<AhpResult> {
    if (!USE_MOCK) return toAhpResult(await http(`/api/profiles/${await realProfileId()}/versions`, { method: 'POST', body: JSON.stringify({ pairs, activate: true }) }))
    const r = calculateAHP(pairs)
    if (!r.isValid) throw new ApiError(422, 'CR di atas 0,10. Profil tidak bisa diaktifkan.')
    profilePairs = pairs; profileVersion += 1
    profileVersions = [...profileVersions.map((v) => ({ ...v, active: false })), { id: profileVersion, version: profileVersion, ci: r.ci, cr: r.cr, active: true, createdAt: new Date().toISOString().slice(0, 10), pairs }]
    return delay(r)
  },
}
