import { useState } from 'react'
import type { Profile } from '../../types/api'

export default function RecommendationForm({ profiles, busy, serverError, onSubmit, admin = false, onInputChange }:
  { profiles: Profile[]; busy: boolean; serverError: string; onSubmit: (budget: number, profileId: number) => void; admin?: boolean; onInputChange?: () => void }) {
  const [budget, setBudget] = useState('')
  const [profileId, setProfileId] = useState<number>(profiles[0]?.id ?? 0)
  const [err, setErr] = useState('')
  const submit = () => {
    if (busy) return
    const clean = budget.replace(/[.\s]/g, '')
    const n = /^\d+$/.test(clean) ? Number(clean) : 0
    if (!Number.isSafeInteger(n) || n <= 0) return setErr('Isi anggaran dengan angka Rupiah lebih dari 0, misalnya 10000000.')
    if (!profiles.length) return setErr('Belum ada profil aktif. Hubungi admin.')
    setErr(''); onSubmit(n, profiles.find((profile) => profile.id === profileId)?.id ?? profiles[0].id)
  }
  return (
    <section id="form-rekomendasi" className="glass p-6 sm:p-8 scroll-mt-28">
      <h2 className="text-2xl font-bold">{admin ? 'Simulasi rekomendasi' : 'Cari rekomendasi'}</h2>
      <p className="mt-1 text-sm text-mist/70">{admin ? 'Masukkan anggaran dan pilih profil pembobotan valid, lalu lihat hasil rekomendasi serta pembuktian matematis AHP–SAW.' : 'Dua isian, hasilnya langsung berupa peringkat.'}</p>
      <div className="mt-6 space-y-5">
        <div>
          <label htmlFor="budget" className="block mb-1 font-semibold">Anggaran maksimum (Rupiah)</label>
          <input id="budget" name="budget" inputMode="numeric" className="field" placeholder="Contoh: 10000000" value={budget} disabled={admin && busy}
            onChange={(e) => { setBudget(e.target.value); setErr(''); onInputChange?.() }} onKeyDown={(e) => e.key === 'Enter' && submit()}
            aria-invalid={!!err} aria-describedby="budget-err" />
          <p id="budget-err" role="alert" className="mt-1 text-sm text-coral min-h-5">{err}</p>
        </div>
        <div>
          <label htmlFor="profil" className="block mb-1 font-semibold">Profil kebutuhan akademik</label>
          <select id="profil" name="profileId" className="field" disabled={admin && busy} value={profiles.find((profile) => profile.id === profileId)?.id ?? profiles[0]?.id ?? ''}
            onChange={(e) => { setProfileId(Number(e.target.value)); onInputChange?.() }}>
            {profiles.map((p) => <option key={p.id} value={p.id}>{admin ? `${p.name} · v${p.version}` : p.name}</option>)}
          </select>
          <p className="mt-1 text-xs text-mist/60">{admin ? 'Pilih versi profil aktif yang akan digunakan sepanjang simulasi read-only.' : 'Profil menentukan seberapa penting harga, RAM, prosesor, dan lainnya untuk kebutuhanmu.'}</p>
        </div>
        {serverError && <p role="alert" className="text-coral text-sm">{serverError}</p>}
        <button className="neu neu-amber w-full" style={{ padding: '.85rem 1.2rem' }} disabled={busy} onClick={submit}>{busy ? 'Menghitung…' : (admin ? 'Cari rekomendasi' : 'Hitung rekomendasi')}</button>
      </div>
    </section>
  )
}
