import { useState } from 'react'
import type { Profile } from '../../types/api'

export default function RecommendationForm({ profiles, busy, serverError, onSubmit }:
  { profiles: Profile[]; busy: boolean; serverError: string; onSubmit: (budget: number, profileId: number) => void }) {
  const [budget, setBudget] = useState('')
  const [profileId, setProfileId] = useState<number>(profiles[0]?.id ?? 0)
  const [err, setErr] = useState('')
  const submit = () => {
    const clean = budget.replace(/[.\s]/g, '')
    const n = /^\d+$/.test(clean) ? Number(clean) : 0
    if (!n) return setErr('Isi anggaran dengan angka Rupiah lebih dari 0, misalnya 10000000.')
    if (!profiles.length) return setErr('Belum ada profil aktif. Hubungi admin.')
    setErr(''); onSubmit(n, profileId || profiles[0].id)
  }
  return (
    <section id="form-rekomendasi" className="glass p-5 sm:p-7 max-w-xl mx-auto scroll-mt-24">
      <h2 className="text-2xl font-bold">Cari rekomendasi</h2>
      <div className="mt-5 space-y-5">
        <div>
          <label htmlFor="budget" className="block mb-1 font-semibold">Anggaran maksimum (Rupiah)</label>
          <input id="budget" inputMode="numeric" className="field" placeholder="10000000" value={budget}
            onChange={(e) => setBudget(e.target.value)} aria-invalid={!!err} aria-describedby="budget-err" />
          <p id="budget-err" role="alert" className="mt-1 text-sm text-coral min-h-5">{err}</p>
        </div>
        <div>
          <label htmlFor="profil" className="block mb-1 font-semibold">Profil kebutuhan akademik</label>
          <select id="profil" className="field" value={profileId || profiles[0]?.id} onChange={(e) => setProfileId(Number(e.target.value))}>
            {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        {serverError && <p role="alert" className="text-coral text-sm">{serverError}</p>}
        <button className="neu neu-amber w-full" disabled={busy} onClick={submit}>{busy ? 'Menghitung…' : 'Hitung rekomendasi'}</button>
      </div>
    </section>
  )
}
