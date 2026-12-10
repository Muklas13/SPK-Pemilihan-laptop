// Satu-satunya pintu FE ke data. VITE_USE_MOCK=true -> mockLdss.json; false -> API Next.js (Hari 5).
// Laptop, kriteria, dan auth sudah disesuaikan dengan route Fadil (branch feat/be-db-auth-master).
// Profil dan rekomendasi (Saka) masih ASUMSI sampai route-nya ada.
import mock from '../data/mockLdss.json'
import type { AhpResult, Criterion, DashboardSummary, Laptop, LaptopInput, PairInput, Profile, ProfileVersion, Snapshot } from '../types/api'
import { calculateAHP, calculateSAW } from './mockEngine'
import { fromApiCriterion, fromApiLaptop, toApiColumns, toApiCriterion, toApiSources, type ApiCriterion, type ApiLaptop } from './adapters'

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'
const BASE = import.meta.env.VITE_API_BASE_URL ?? ''

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(BASE + path, {
    credentials: 'include', headers: { 'Content-Type': 'application/json' }, ...init,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    if (res.status === 401 && !path.includes('/auth/login')) { // sesi habis -> paksa login ulang
      sessionStorage.removeItem('ldss_admin')
      if (location.pathname.startsWith('/admin') && !location.pathname.startsWith('/admin/login')) location.assign('/admin/login')
    }
    throw new ApiError(res.status, body.error ?? body.message ?? 'Permintaan gagal. Coba lagi sebentar lagi.')
  }
  return res.json() as Promise<T>
}
const listLaptops = async (all: boolean): Promise<Laptop[]> =>
  (await http<{ laptops: ApiLaptop[] }>(`/api/laptops${all ? '?all=true' : ''}`)).laptops.map(fromApiLaptop)
export class ApiError extends Error { constructor(public status: number, msg: string) { super(msg) } }
const delay = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 150))

// ---- state mock (hilang saat refresh) ----
let laptops = mock.laptops as Laptop[]
let criteria = mock.criteria as Criterion[]
let profilePairs = mock.profile.pairs as PairInput[]
let profileVersion = 1
let profileVersions: ProfileVersion[] = (() => { const r = calculateAHP(profilePairs); return [{ id: 1, version: 1, ci: r.ci, cr: r.cr, active: true, createdAt: '2026-12-08', pairs: profilePairs }] })()
const realProfileId = async () => { // ASUMSI: GET /api/profiles mengembalikan array profil aktif
  const p = await http<Profile[]>('/api/profiles'); if (!p.length) throw new ApiError(404, 'Belum ada profil.'); return p[0].id
}
const snapshots = new Map<string, Snapshot>()
const SESSION_KEY = 'ldss_admin'

export const isAdminSession = () => sessionStorage.getItem(SESSION_KEY) === '1'

export const api = {
  // ---------- publik ----------
  async getLaptops(): Promise<Laptop[]> {
    return USE_MOCK ? delay(laptops.filter((l) => l.active)) : listLaptops(false)
  },
  async getProfiles(): Promise<Profile[]> {
    if (!USE_MOCK) return http('/api/profiles')
    const r = calculateAHP(profilePairs)
    return delay([{ id: mock.profile.id, name: mock.profile.name, versionId: profileVersion, version: profileVersion, cr: r.cr }])
  },
  async recommend(budget: number, profileId: number): Promise<Snapshot> {
    if (!USE_MOCK) return http('/api/recommendations', { method: 'POST', body: JSON.stringify({ budget, profileId }) })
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
    if (!USE_MOCK) return http(`/api/recommendations/${id}`)
    const s = snapshots.get(id)
    if (!s) throw new ApiError(404, 'Hasil tidak ditemukan. Hitung rekomendasi lagi.')
    return delay(s)
  },
  // ---------- admin ----------
  async login(username: string, password: string): Promise<void> {
    if (!USE_MOCK) { await http('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }); sessionStorage.setItem(SESSION_KEY, '1'); return }
    if (username === 'admin' && password === 'admin123') { sessionStorage.setItem(SESSION_KEY, '1'); return delay(undefined) }
    throw new ApiError(401, 'Username atau password salah.') // pesan umum (FR-01)
  },
  async logout(): Promise<void> {
    if (!USE_MOCK) await http('/api/auth/logout', { method: 'POST' }).catch(() => {})
    sessionStorage.removeItem(SESSION_KEY)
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
  async getProfileVersions(): Promise<ProfileVersion[]> { // ASUMSI: GET /api/profiles/{id}/versions -> { versions } atau array
    if (!USE_MOCK) { const r = await http<{ versions?: ProfileVersion[] } | ProfileVersion[]>(`/api/profiles/${await realProfileId()}/versions`); return Array.isArray(r) ? r : r.versions ?? [] }
    return delay([...profileVersions].sort((a, b) => b.version - a.version))
  },
  async getActivePairs(): Promise<PairInput[]> { // dipakai sebagai nilai awal form; bila API tidak mengirim pasangan, pakai fixture
    const active = (await api.getProfileVersions()).find((v) => v.active)
    return active?.pairs ?? (mock.profile.pairs as PairInput[])
  },
  async calculateProfile(pairs: PairInput[]): Promise<AhpResult> { // hitung tanpa aktivasi
    // ASUMSI: POST /api/profiles/{id}/versions { pairs, activate:false } -> AhpResult
    if (!USE_MOCK) return http(`/api/profiles/${await realProfileId()}/versions`, { method: 'POST', body: JSON.stringify({ pairs, activate: false }) })
    return delay(calculateAHP(pairs))
  },
  async activateProfile(pairs: PairInput[]): Promise<AhpResult> {
    if (!USE_MOCK) return http(`/api/profiles/${await realProfileId()}/versions`, { method: 'POST', body: JSON.stringify({ pairs, activate: true }) })
    const r = calculateAHP(pairs)
    if (!r.isValid) throw new ApiError(422, 'CR di atas 0,10. Profil tidak bisa diaktifkan.')
    profilePairs = pairs; profileVersion += 1
    profileVersions = [...profileVersions.map((v) => ({ ...v, active: false })), { id: profileVersion, version: profileVersion, ci: r.ci, cr: r.cr, active: true, createdAt: new Date().toISOString().slice(0, 10), pairs }]
    return delay(r)
  },
}
