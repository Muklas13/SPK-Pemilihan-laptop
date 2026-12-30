import { useState } from 'react'
import type { CriterionCode, RecommendationSimulation, SawItem } from '../../types/api'
import { CODES, CRITERIA_META, rupiah } from '../../lib/formatters'
import AhpTrace from './AhpTrace'
import { FormulaCard, methodName, precise, StageTabs } from './traceHelpers'

const STAGES = [
  'Seleksi',
  'Matriks X',
  'Min / Maks',
  'Normalisasi R',
  'Pembobotan Y',
  'Preferensi V',
  'Peringkat',
  'Kesimpulan',
] as const

const nameOf = (item: SawItem) => item.model ?? String(item.laptopId)
const statusName = {
  ELIGIBLE: 'Lolos',
  OVER_BUDGET: 'Melebihi anggaran',
  INACTIVE: 'Laptop nonaktif',
  INVALID_VALUES: 'Nilai tidak valid',
} as const
type MatrixKey = 'rawValues' | 'normalizedValues' | 'contributions'

export function RankingTable({ result }: { result: RecommendationSimulation }) {
  return (
    <div className="tbl-wrap">
      <table className="tbl" aria-label="Peringkat seluruh kandidat yang lolos">
        <thead>
          <tr>
            <th scope="col">Rank</th>
            <th scope="col" className="text-left!">Laptop</th>
            <th scope="col">Harga</th>
            <th scope="col">RAM / SSD</th>
            <th scope="col">Preferensi V</th>
          </tr>
        </thead>
        <tbody>
          {result.items.map((item) => (
            <tr className={item.rank === 1 ? 'top' : undefined} key={item.laptopId}>
              <td>{item.rank}</td>
              <td className="text-left!">{nameOf(item)}</td>
              <td>{rupiah(item.rawValues.C1)}</td>
              <td>{item.rawValues.C2} / {item.rawValues.C4} GB</td>
              <td><strong title={String(item.score)}>{item.scoreDisplay}</strong></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function SawTrace({ result }: { result: RecommendationSimulation }) {
  const [stage, setStage] = useState(0)
  const [selection, setSelection] = useState({ laptopId: String(result.items[0]?.laptopId ?? ''), code: 'C1' as CriterionCode })
  const [selectionFilter, setSelectionFilter] = useState<'all' | 'eligible' | 'excluded'>('all')
  const { trace, items } = result
  const candidate = items.find((item) => String(item.laptopId) === selection.laptopId) ?? items[0]
  const code = selection.code
  const criterion = trace.criteria.find((entry) => entry.code === code)
  const x = candidate?.rawValues[code]
  const r = candidate?.normalizedValues[code]
  const y = candidate?.contributions[code]
  const weight = trace.profile.weights[code]
  const first = items[0]
  const top = items.filter((item) => item.rank === 1)
  const displayedCandidates = trace.alternatives.filter(({ eligibility }) =>
    selectionFilter === 'all' || (eligibility.status === 'ELIGIBLE') === (selectionFilter === 'eligible'),
  )
  const matrixKey = ({ 1: 'rawValues', 3: 'normalizedValues', 4: 'contributions' } as Partial<Record<number, MatrixKey>>)[stage]

  return (
    <section className="glass p-5 sm:p-7 space-y-5">
      <header className="space-y-1">
        <h2 className="text-2xl font-bold">Pembuktian Matematis Hybrid AHP–SAW</h2>
        <p className="text-sm text-mist/75">
          Bobot dari <strong>{result.profileName} v{result.profileVersion}</strong> · {methodName(trace.profile.identity?.weightingMethod)} · CR {precise(trace.profile.cr)}. Seluruh nilai diambil langsung dari backend calculation trace.
        </p>
      </header>

      <div className="tbl-wrap">
        <table className="tbl" aria-label="Bobot AHP yang digunakan">
          <thead>
            <tr>
              <th scope="col">Bobot AHP</th>
              {CODES.map((key) => <th scope="col" key={key}>{key} {CRITERIA_META[key].name}</th>)}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row" className="text-left!">wⱼ</th>
              {CODES.map((key) => (
                <td key={key} title={String(trace.profile.weights[key])}>
                  <strong>{precise(trace.profile.weights[key])}</strong>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {result.ahp ? (
        <details className="rounded-xl border border-white/15 bg-white/5 p-4">
          <summary className="cursor-pointer font-semibold text-aqua text-sm">
            Lihat tahapan perhitungan AHP pembentuk bobot ini
          </summary>
          <div className="mt-4">
            <AhpTrace result={result.ahp} />
          </div>
        </details>
      ) : (
        <p className="text-xs text-mist/65">
          Simulasi ini menggunakan bobot aktif yang tersimpan di database. Untuk melihat trace lengkap AHP, buka menu Profil AHP.
        </p>
      )}

      <StageTabs stages={STAGES} selected={stage} onSelect={setStage} label="Tahapan perhitungan SAW" />

      <div className="space-y-4">
        {stage === 0 && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold">1. Seleksi alternatif &amp; alasan eksklusi</h3>
                <p className="text-sm text-mist/70">
                  {trace.alternatives.length} laptop diperiksa terhadap anggaran {rupiah(trace.budget)} sebelum normalisasi.
                </p>
              </div>
              <label htmlFor="saw-filter" className="flex items-center gap-2 text-sm">
                <span>Tampilkan</span>
                <select id="saw-filter" name="saw-filter" className="field w-44" value={selectionFilter} onChange={(e) => setSelectionFilter(e.target.value as 'all' | 'eligible' | 'excluded')}>
                  <option value="all">Semua ({trace.alternatives.length})</option>
                  <option value="eligible">Lolos ({items.length})</option>
                  <option value="excluded">Tidak lolos ({trace.alternatives.length - items.length})</option>
                </select>
              </label>
            </div>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th scope="col">Laptop diperiksa</th>
                    <th scope="col">Harga (C1)</th>
                    <th scope="col">Status aktif</th>
                    <th scope="col">Keputusan &amp; alasan</th>
                  </tr>
                </thead>
                <tbody>
                  {!displayedCandidates.length && (
                    <tr><td colSpan={4} className="text-center!">Tidak ada kandidat pada filter ini.</td></tr>
                  )}
                  {displayedCandidates.map((item) => {
                    const st = item.eligibility.status
                    return (
                      <tr key={item.laptopId} className={st === 'ELIGIBLE' ? undefined : 'opacity-80'}>
                        <td>{item.model ?? item.laptopId}</td>
                        <td>{item.rawValues.C1 !== null ? rupiah(item.rawValues.C1) : 'Tidak valid'}</td>
                        <td>{item.active ? 'Aktif' : 'Nonaktif'}</td>
                        <td>
                          <span className={`pill ${st === 'ELIGIBLE' ? 'text-aqua!' : 'text-coral!'}`}>
                            {statusName[st]}
                            {st === 'INVALID_VALUES' && item.eligibility.invalidCriteria?.length
                              ? ` (${item.eligibility.invalidCriteria.join(', ')})`
                              : ''}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {stage > 0 && !items.length && (
          <div className="rounded-xl border border-coral/40 bg-coral/10 p-4 text-sm text-coral">
            Tidak ada kandidat yang lolos seleksi pada anggaran {rupiah(trace.budget)}, sehingga normalisasi R, pembobotan Y, dan peringkat tidak dijalankan.
          </div>
        )}

        {matrixKey && candidate && criterion && x !== undefined && r !== undefined && y !== undefined && (
          <>
            <div>
              <h3 className="text-lg font-semibold">
                {stage === 1 ? '2. Matriks keputusan (X)' : stage === 3 ? '4. Matriks normalisasi (R)' : '5. Matriks terbobot (Y)'}
              </h3>
              <p className="text-sm text-mist/70">
                Klik nilai sel pada tabel untuk melihat rumus dan substitusi angka aktual dari backend engine.
              </p>
            </div>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th scope="col">Alternatif</th>
                    {CODES.map((key) => <th scope="col" key={key}>{key}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.laptopId} className={String(item.laptopId) === String(candidate.laptopId) ? 'top' : undefined}>
                      <th scope="row" className="text-left!">{nameOf(item)}</th>
                      {CODES.map((key) => {
                        const val = item[matrixKey][key]
                        const isPicked = String(item.laptopId) === String(candidate.laptopId) && key === code
                        return (
                          <td key={key}>
                            <button
                              type="button"
                              aria-pressed={isPicked}
                              className={`cursor-pointer rounded px-1.5 py-0.5 transition ${isPicked ? 'bg-amber text-[#1a1330] font-bold' : 'hover:bg-white/10'}`}
                              title={String(val)}
                              onClick={() => setSelection({ laptopId: String(item.laptopId), code: key })}
                            >
                              {precise(val)}
                            </button>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <FormulaCard
              title={`${nameOf(candidate)} · ${code} ${CRITERIA_META[code].name} (${criterion.attribute === 'cost' ? 'Cost' : 'Benefit'})`}
              rule={
                stage === 1
                  ? 'Xᵢⱼ = nilai kriteria alternatif'
                  : stage === 4
                    ? 'Yᵢⱼ = Rᵢⱼ × wⱼ'
                    : criterion.attribute === 'cost'
                      ? 'Rᵢⱼ = min(Xⱼ) / Xᵢⱼ'
                      : 'Rᵢⱼ = Xᵢⱼ / max(Xⱼ)'
              }
              values={
                stage === 1
                  ? `Xᵢⱼ = ${precise(x)} ${CRITERIA_META[code].unit}`
                  : stage === 4
                    ? `${precise(r)} × ${precise(weight)}`
                    : criterion.attribute === 'cost'
                      ? `${precise(criterion.min!)} / ${precise(x)}`
                      : `${precise(x)} / ${precise(criterion.max!)}`
              }
              outcome={precise(stage === 1 ? x : stage === 3 ? r : y)}
            >
              {stage === 1
                ? 'Nilai mentah kriteria ini menjadi masukan untuk proses normalisasi.'
                : stage === 3
                  ? 'Alternatif terbaik pada kriteria ini memperoleh nilai normalisasi 1.'
                  : 'Kontribusi terbobot ini dijumlahkan bersama 5 kriteria lain untuk membentuk skor V.'}
            </FormulaCard>
          </>
        )}

        {stage === 2 && first && criterion && (
          <>
            <div>
              <h3 className="text-lg font-semibold">3. Nilai minimum &amp; maksimum (acuan normalisasi)</h3>
              <p className="text-sm text-mist/70">Dihitung dari {items.length} kandidat yang lolos seleksi. Cost memakai minimum, benefit memakai maksimum.</p>
            </div>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th scope="col">Kriteria</th>
                    <th scope="col">Atribut</th>
                    <th scope="col">Minimum</th>
                    <th scope="col">Maksimum</th>
                    <th scope="col">Acuan normalisasi</th>
                  </tr>
                </thead>
                <tbody>
                  {trace.criteria.map((entry) => (
                    <tr key={entry.code} className={code === entry.code ? 'top' : undefined}>
                      <td>
                        <button type="button" className="underline" aria-pressed={code === entry.code} onClick={() => setSelection({ ...selection, code: entry.code })}>
                          {entry.code} {CRITERIA_META[entry.code].name}
                        </button>
                      </td>
                      <td>{entry.attribute === 'cost' ? 'Cost' : 'Benefit'}</td>
                      <td>{precise(entry.min!)}</td>
                      <td>{precise(entry.max!)}</td>
                      <td><strong>{precise((entry.attribute === 'cost' ? entry.min : entry.max)!)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <FormulaCard
              title={`Acuan ${code} (${CRITERIA_META[code].name})`}
              rule={criterion.attribute === 'cost' ? 'Acuan = min(Xⱼ)' : 'Acuan = max(Xⱼ)'}
              values={`${criterion.attribute === 'cost' ? 'min' : 'max'}(${items.map((item) => precise(item.rawValues[code])).join('; ')})`}
              outcome={precise((criterion.attribute === 'cost' ? criterion.min : criterion.max)!)}
            >
              Nilai acuan digunakan pada seluruh baris kriteria ini untuk menghitung matriks R.
            </FormulaCard>
          </>
        )}

        {stage === 5 && candidate && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold">6. Nilai preferensi (V)</h3>
                <p className="text-sm text-mist/70">Menjumlahkan seluruh kontribusi terbobot (Yᵢⱼ) untuk alternatif terpilih.</p>
              </div>
              <label htmlFor="saw-pref-alt" className="flex items-center gap-2 text-sm">
                <span>Alternatif</span>
                <select id="saw-pref-alt" name="saw-pref-alt" className="field max-w-sm" value={selection.laptopId} onChange={(e) => setSelection({ ...selection, laptopId: e.target.value })}>
                  {items.map((item) => <option value={String(item.laptopId)} key={item.laptopId}>{nameOf(item)}</option>)}
                </select>
              </label>
            </div>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th scope="col">Alternatif</th>
                    {CODES.map((key) => <th scope="col" key={key}>{key}</th>)}
                    <th scope="col">Preferensi V</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="top">
                    <th scope="row" className="text-left!">{nameOf(candidate)}</th>
                    {CODES.map((key) => <td key={key}>{precise(candidate.contributions[key])}</td>)}
                    <td><strong>{precise(candidate.score)}</strong></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <FormulaCard
              title={`Agregasi kontribusi · ${nameOf(candidate)}`}
              rule="Vᵢ = Σⱼ Yᵢⱼ"
              values={CODES.map((key) => precise(candidate.contributions[key])).join(' + ')}
              outcome={precise(candidate.score)}
            >
              Skor V presisi penuh menjadi dasar pengurutan peringkat rekomendasi.
            </FormulaCard>
          </>
        )}

        {stage === 6 && first && (
          <>
            <h3 className="text-lg font-semibold">7. Peringkat &amp; kebijakan seri</h3>
            <RankingTable result={result} />
            <FormulaCard
              title="Competition ranking"
              rule="Urutkan V menurun · |V − V acuan| ≤ ε mendapat peringkat sama"
              values={`V acuan teratas = ${precise(trace.ranking.ties.find((group) => group.rank === 1)?.anchorScore ?? first.score)}; ε = ${precise(trace.ranking.tolerance)}`}
              outcome={`${items.length} kandidat · ${trace.ranking.ties.length} grup seri`}
            >
              Skor tampilan dibulatkan 4 desimal, sementara pengurutan engine menggunakan presisi penuh.
            </FormulaCard>
            {!!trace.ranking.ties.length && (
              <ul className="space-y-2 text-sm">
                {trace.ranking.ties.map((tie) => (
                  <li key={tie.rank} className="rounded-xl border border-white/15 bg-white/5 p-3">
                    <strong className="text-amber">Seri di peringkat {tie.rank}</strong> · Acuan {precise(tie.anchorScore)} ·{' '}
                    {tie.laptopIds.map((id) => items.find((item) => String(item.laptopId) === id)?.model ?? id).join(', ')}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {stage === 7 && first && (
          <>
            <h3 className="text-lg font-semibold">8. Kesimpulan rekomendasi</h3>
            <p className="text-sm text-mist/70">Berlaku untuk anggaran {rupiah(result.budget)}, profil {result.profileName} v{result.profileVersion}, dan kandidat aktif pada simulasi ini.</p>
            <FormulaCard
              title="Alternatif teratas"
              rule="Rekomendasikan semua alternatif dengan rank = 1"
              values={top.map((item) => `${nameOf(item)}: V = ${precise(item.score)}`).join('; ')}
              outcome={top.map(nameOf).join(' · ')}
            >
              {top.length > 1
                ? 'Alternatif ini berada dalam grup peringkat 1 yang sama sesuai toleransi seri.'
                : 'Alternatif ini meraih skor preferensi V tertinggi dari seluruh kandidat yang lolos seleksi.'}
            </FormulaCard>
          </>
        )}
      </div>
    </section>
  )
}
