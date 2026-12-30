import type { AhpResult, Criterion, DashboardSummary, Laptop, LaptopInput, PairInput, Profile, ProfileVersion, RecommendationSimulation, Snapshot, WeightingMethod } from '../types/api'
import { fromApiCriterion, fromApiLaptop, toApiColumns, toApiCriterion, toApiSources, type ApiCriterion, type ApiLaptop } from './adapters'
import { CODES } from './formatters'

const USE_MOCK = import.meta.env.DEV && import.meta.env.VITE_USE_MOCK === 'true'
async function loadMock() {
  if (import.meta.env.DEV) return import('./mockEngine')
  throw new Error('Mode mock hanya tersedia di development.')
}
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

const listProfiles = async (): Promise<Profile[]> => {
  const r = await http<Profile[] | { profiles?: Profile[] }>('/api/profiles')
  return Array.isArray(r) ? r : r.profiles ?? []
}
const PROFILE_KEY = 'ldss_profile_id'
const CREATED_KEY = 'ldss_created_profiles'
const createdProfiles = (): { id: number; name: string }[] => { try { return JSON.parse(sessionStorage.getItem(CREATED_KEY) ?? '[]') } catch { return [] } }
const selectedProfileId = () => { const n = Number(sessionStorage.getItem(PROFILE_KEY)); return n > 0 ? n : null }
const editableProfileId = async () => selectedProfileId() ?? (await listProfiles())[0]?.id
const snapshots = new Map<string, Snapshot>()
const SESSION_KEY = 'ldss_admin'
const TOKEN_KEY = 'ldss_admin_token' // Bearer token (cadangan saat cookie lintas domain diblokir browser)
const clearAdminSession = () => { sessionStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(TOKEN_KEY) }

export const isAdminSession = () => sessionStorage.getItem(SESSION_KEY) === '1'

async function submitProfileVersion(
  pairs: PairInput[], weightingMethod: WeightingMethod, action: 'calculate' | 'save' | 'activate',
): Promise<AhpResult> {
  if (!USE_MOCK) {
    const id = await editableProfileId()
    if (!id) throw new ApiError(404, 'Belum ada profil. Buat profil dulu di bagian "Buat profil baru".')
    return http<AhpResult>(`/api/profiles/${id}/versions`, {
      method: 'POST',
      body: JSON.stringify({ pairs, weightingMethod, dryRun: action === 'calculate', activate: action === 'activate' }),
    })
  }
  const { mockState, calculateAHP } = await loadMock()
  const result = calculateAHP(pairs, weightingMethod)
  if (action === 'calculate') return delay(result)
  if (action === 'activate' && !result.isValid) throw new ApiError(422, 'Profil tidak konsisten.')
  const version = mockState.versions.length + 1
  const active = action === 'activate'
  if (active) mockState.versions = mockState.versions.map((previous) => ({ ...previous, active: false }))
  mockState.versions.push({
    id: version, version, active, ci: result.ci, cr: result.cr, weightingMethod, pairs,
    createdAt: new Date().toISOString(),
  })
  return delay(result)
}

export const api = {
  async verifyAdminSession(): Promise<void> {
    if (!USE_MOCK) await http('/api/auth/me')
  },
  async getSimulationProfiles(): Promise<Profile[]> {
    const profiles = USE_MOCK ? (await loadMock()).simulationProfiles() : await listProfiles()
    return profiles.filter((profile) => profile.isValid !== false && Number.isFinite(profile.cr) && profile.cr <= 0.10)
  },
  async simulate(budget: number, profile: Profile): Promise<RecommendationSimulation> {
    if (USE_MOCK) return delay((await loadMock()).simulate(budget, profile.id, profile.versionId))
    return http('/api/recommendations', {
      method: 'POST',
      body: JSON.stringify({ budget, profileId: profile.id, profileVersionId: profile.versionId, dryRun: true }),
    })
  },
  // ---------- publik ----------
  async getLaptops(): Promise<Laptop[]> {
    if (!USE_MOCK) return listLaptops(false)
    const { mockState } = await loadMock()
    return delay(mockState.laptops.filter((laptop) => laptop.active))
  },
  async getProfiles(): Promise<Profile[]> {
    if (!USE_MOCK) return listProfiles()
    const { mockState, activeVersion } = await loadMock()
    const { id: versionId, version, cr, weightingMethod } = activeVersion()
    return delay([{ ...mockState.profile, versionId, version, cr, weightingMethod }])
  },
  async recommend(budget: number, profileId: number): Promise<Snapshot> {
    if (!USE_MOCK) {
      const snap = await http<Snapshot>('/api/recommendations', { method: 'POST', body: JSON.stringify({ budget, profileId }) })
      const withId = snap.id ? snap : { ...snap, id: `local-${crypto.randomUUID()}` } // hasil kosong mungkin tidak disimpan server
      snapshots.set(withId.id, withId)
      return withId
    }
    const mock = await loadMock()
    const snap = mock.recommend(budget)
    snapshots.set(snap.id, snap)
    return delay(snap)
  },
  async getSnapshot(id: string): Promise<Snapshot> {
    const s = snapshots.get(id)
    if (!USE_MOCK && !id.startsWith('local-')) {
      const stored = await http<Snapshot>(`/api/recommendations/${id}`)
      return s?.trace ? { ...stored, trace: s.trace } : stored
    }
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
    const { mockState } = await loadMock()
    return delay({ activeLaptops: mockState.laptops.filter((l) => l.active).length, validProfiles: 1 })
  },
  async getAllLaptops(): Promise<Laptop[]> { // admin: termasuk nonaktif (?all=true)
    if (!USE_MOCK) return listLaptops(true)
    const { mockState } = await loadMock()
    return delay([...mockState.laptops])
  },
  async saveLaptop(input: LaptopInput, id?: string | number): Promise<Laptop> {
    if (!USE_MOCK) {
      // PUT hanya mengubah kolom laptops (sumber belum didukung API), POST mengirim sumber sekalian
      const body = id ? toApiColumns(input) : { ...toApiColumns(input), sources: toApiSources(input.sources) }
      const r = await http<{ laptop: ApiLaptop }>(id ? `/api/laptops/${id}` : '/api/laptops', { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) })
      return fromApiLaptop(r.laptop)
    }
    const { mockState } = await loadMock()
    if (mockState.laptops.some((l) => l.sku === input.sku && l.id !== id)) throw new ApiError(409, 'SKU laptop sudah terdaftar (duplikat)')
    if (id) {
      const existing = mockState.laptops.find((l) => l.id === id)
      if (!existing) throw new ApiError(404, 'Laptop tidak ditemukan.')
      const updated = { ...input, id, sources: existing.sources }
      mockState.laptops = mockState.laptops.map((l) => l.id === id ? updated : l)
      return delay(updated)
    }
    const laptop = { ...input, id: `N${Date.now()}` }
    mockState.laptops.push(laptop)
    return delay(laptop)
  },
  async setLaptopActive(id: string | number, active: boolean): Promise<void> {
    if (!USE_MOCK) { await http(`/api/laptops/${id}`, { method: 'PATCH', body: JSON.stringify({ active }) }); return }
    const { mockState } = await loadMock()
    mockState.laptops = mockState.laptops.map((l) => (l.id === id ? { ...l, active } : l))
    return delay(undefined)
  },
  async getCriteria(): Promise<Criterion[]> {
    if (!USE_MOCK) return (await http<{ criteria: ApiCriterion[] }>('/api/criteria')).criteria.map(fromApiCriterion)
    const { mockState } = await loadMock()
    return delay(mockState.criteria)
  },
  async saveCriteria(next: Criterion[]): Promise<void> {
    if (!USE_MOCK) { // API mengubah satu kriteria per request
      await Promise.all(next.map((c) => http('/api/criteria', { method: 'PUT', body: JSON.stringify(toApiCriterion(c)) }))); return
    }
    const { mockState } = await loadMock()
    const updates = new Map(next.map((entry) => [entry.code, entry]))
    mockState.criteria = mockState.criteria.map((entry) => updates.get(entry.code) ?? entry)
    return delay(undefined)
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
  async getProfileVersions(): Promise<ProfileVersion[]> {
    if (!USE_MOCK) {
      const id = await editableProfileId()
      if (!id) return []
      const { versions } = await http<{ versions: ProfileVersion[] }>(`/api/profiles/${id}/versions`)
      return versions
    }
    const { mockState } = await loadMock()
    return delay([...mockState.versions].sort((a, b) => b.version - a.version))
  },
  async getActivePairs(): Promise<PairInput[]> {
    const active = (await api.getProfileVersions()).find((version) => version.active)
    if (active) {
      if (active.pairs?.length !== 15) throw new ApiError(500, 'Pasangan versi aktif tidak lengkap.')
      return active.pairs
    }
    return CODES.flatMap((criterionI, index) => CODES.slice(index + 1).map((criterionJ) => ({
      criterionI, criterionJ, value: 1,
    })))
  },
  calculateProfile(pairs: PairInput[], method: WeightingMethod) {
    return submitProfileVersion(pairs, method, 'calculate')
  },
  saveProfile(pairs: PairInput[], method: WeightingMethod) {
    return submitProfileVersion(pairs, method, 'save')
  },
  activateProfile(pairs: PairInput[], method: WeightingMethod) {
    return submitProfileVersion(pairs, method, 'activate')
  },
}
