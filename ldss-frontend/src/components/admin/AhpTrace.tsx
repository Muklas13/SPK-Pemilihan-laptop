import { useId, useState } from 'react'
import type { AhpResult } from '../../types/api'
import { CRITERIA_META } from '../../lib/formatters'
import { FormulaCard, methodName, precise, StageTabs } from './traceHelpers'

const STEPS = ['Matriks A', 'Bobot prioritas', 'Konsistensi'] as const
const vector = (values: readonly number[], separator: string) => values.map(precise).join(separator)

export default function AhpTrace({ result }: { result: AhpResult }) {
  const [stage, setStage] = useState(0)
  const [row, setRow] = useState(0)
  const rowId = useId()
  const { trace } = result
  const { criteria, matrix, weighting } = trace
  const codes = criteria.map((code) => `${code} ${CRITERIA_META[code].name}`)
  const weights = criteria.map((code) => result.weights[code])
  const n = criteria.length
  const firstPair = matrix[0][1]
  const selected = criteria[row]
  const gm = weighting.method === 'GEOMETRIC_MEAN' ? weighting : null
  const cm = weighting.method === 'COLUMN_MEAN' ? weighting : null

  return (
    <section className="glass p-5 sm:p-7 space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold">Tahapan Perhitungan AHP</h2>
          <p className="text-sm text-mist/70">
            Metode {methodName(result.weightingMethod)} · {n} kriteria
          </p>
        </div>
        <span className="pill">Σw = {precise(trace.weightSum)}</span>
      </div>

      <StageTabs stages={STEPS} selected={stage} onSelect={setStage} label="Tahapan pembobotan AHP" />

      <div className="space-y-4">
        {stage === 0 && (
          <>
            <div>
              <h3 className="text-lg font-semibold">1. Matriks perbandingan berpasangan (A)</h3>
              <p className="text-sm text-mist/70">Membandingkan kepentingan kriteria pada baris terhadap kolom. Diagonal bernilai 1 dan segitiga bawah adalah resiprokal.</p>
            </div>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th scope="col">Kriteria</th>
                    {criteria.map((code) => <th scope="col" key={code}>{code}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {matrix.map((values, i) => (
                    <tr key={criteria[i]}>
                      <th scope="row" className="text-left!">{codes[i]}</th>
                      {values.map((value, j) => (
                        <td key={criteria[j]} title={String(value)}>{precise(value)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <FormulaCard
              title="Diagonal dan nilai resiprokal"
              rule="aᵢᵢ = 1 · aⱼᵢ = 1 / aᵢⱼ"
              values={`a₁₁ = 1; a₂₁ = 1 / ${precise(firstPair)}`}
              outcome={`a₁₁ = ${precise(matrix[0][0])} · a₂₁ = ${precise(matrix[1][0])}`}
            >
              Entri kebalikan mewakili perbandingan yang sama dengan arah sebaliknya.
            </FormulaCard>
          </>
        )}

        {stage === 1 && (
          <>
            <div>
              <h3 className="text-lg font-semibold">2. Pembobotan prioritas ({methodName(result.weightingMethod)})</h3>
              <p className="text-sm text-mist/70">Mengubah matriks perbandingan menjadi bobot ternormalisasi. Jumlah bobot = {precise(trace.weightSum)}.</p>
            </div>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th scope="col">Kriteria</th>
                    {gm ? (
                      <>
                        <th scope="col">Produk baris (Pᵢ)</th>
                        <th scope="col">Geometric Mean (GMᵢ)</th>
                      </>
                    ) : (
                      criteria.map((code) => <th scope="col" key={code}>{code} normal</th>)
                    )}
                    <th scope="col">Bobot (wᵢ)</th>
                  </tr>
                </thead>
                <tbody>
                  {criteria.map((code, i) => (
                    <tr key={code} className={row === i ? 'top' : undefined}>
                      <th scope="row" className="text-left!">{codes[i]}</th>
                      {gm ? (
                        <>
                          <td>{gm.rowProducts[i] === null ? 'Di luar rentang' : precise(gm.rowProducts[i]!)}</td>
                          <td>{precise(gm.geometricMeans[i])}</td>
                        </>
                      ) : (
                        cm?.normalizedMatrix[i].map((value, j) => <td key={criteria[j]}>{precise(value)}</td>)
                      )}
                      <td><strong title={String(result.weights[code])}>{precise(result.weights[code])}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-sm">
              <label htmlFor={rowId} className="font-semibold">Substitusi baris:</label>
              <select id={rowId} name="ahp-trace-row" className="field max-w-xs" value={row} onChange={(e) => setRow(Number(e.target.value))}>
                {codes.map((name, index) => <option key={criteria[index]} value={index}>{name}</option>)}
              </select>
            </div>

            {gm && (
              <div className="grid gap-3 md:grid-cols-2">
                <FormulaCard
                  title={`Perkalian baris ${selected}`}
                  rule="Pᵢ = ∏ aᵢⱼ"
                  values={vector(matrix[row], ' × ')}
                  outcome={gm.rowProducts[row] === null ? 'Produk di luar rentang angka' : precise(gm.rowProducts[row]!)}
                >
                  Produk menggabungkan penilaian kriteria terhadap seluruh kolom.
                </FormulaCard>
                <FormulaCard
                  title={`Geometric Mean baris ${selected}`}
                  rule="GMᵢ = Pᵢ^(1/n)"
                  values={gm.rowProducts[row] === null ? `(${vector(matrix[row], ' × ')})^(1/${n})` : `${precise(gm.rowProducts[row]!)}^(1/${n})`}
                  outcome={precise(gm.geometricMeans[row])}
                >
                  Akar pangkat {n} dari hasil perkalian baris menghasilkan nilai Geometric Mean.
                </FormulaCard>
                <FormulaCard
                  title="Total Geometric Mean"
                  rule="ΣGM = GM₁ + … + GMₙ"
                  values={vector(gm.geometricMeans, ' + ')}
                  outcome={precise(gm.geometricMeanSum)}
                >
                  Total ini menjadi pembagi untuk menormalisasi seluruh bobot.
                </FormulaCard>
                <FormulaCard
                  title={`Normalisasi bobot ${selected}`}
                  rule="wᵢ = GMᵢ / ΣGM"
                  values={`${precise(gm.geometricMeans[row])} / ${precise(gm.geometricMeanSum)}`}
                  outcome={precise(weights[row])}
                >
                  Proporsi kepentingan akhir untuk kriteria terpilih.
                </FormulaCard>
              </div>
            )}

            {cm && (
              <div className="grid gap-3 md:grid-cols-2">
                <FormulaCard
                  title="Normalisasi kolom C1"
                  rule="a′ᵢⱼ = aᵢⱼ / Σₖ aₖⱼ"
                  values={`${precise(matrix[row][0])} / (${vector(matrix.map((entry) => entry[0]), ' + ')})`}
                  outcome={precise(cm.normalizedMatrix[row][0])}
                >
                  Jumlah kolom C1 adalah {precise(cm.columnSums[0])}. Kolom lain menggunakan jumlah masing-masing.
                </FormulaCard>
                <FormulaCard
                  title={`Rata-rata baris ${selected}`}
                  rule="wᵢ = Σⱼ a′ᵢⱼ / n"
                  values={`(${vector(cm.normalizedMatrix[row], ' + ')}) / ${n}`}
                  outcome={precise(weights[row])}
                >
                  Nilai bobot diperoleh dari rata-rata baris pada matriks yang telah dinormalisasi per kolom.
                </FormulaCard>
              </div>
            )}
          </>
        )}

        {stage === 2 && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-semibold">3. Uji konsistensi (λmax, CI, RI, CR)</h3>
              <span className={`pill ${result.isValid ? 'text-amber!' : 'text-coral!'}`}>
                {result.isValid ? 'Konsisten' : 'Tidak konsisten'} · CR {precise(result.cr)} (batas {precise(trace.crLimit)})
              </span>
            </div>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th scope="col">Kriteria</th>
                    <th scope="col">Bobot (w)</th>
                    <th scope="col">Weighted Sum (Aw)</th>
                    <th scope="col">Consistency Vector (λᵢ)</th>
                  </tr>
                </thead>
                <tbody>
                  {criteria.map((code, i) => (
                    <tr key={code} className={row === i ? 'top' : undefined}>
                      <th scope="row" className="text-left!">{codes[i]}</th>
                      <td>{precise(weights[i])}</td>
                      <td>{precise(trace.weightedSums[i])}</td>
                      <td>{precise(trace.consistencyVector[i])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-sm">
              <label htmlFor={rowId} className="font-semibold">Substitusi baris:</label>
              <select id={rowId} name="ahp-consistency-row" className="field max-w-xs" value={row} onChange={(e) => setRow(Number(e.target.value))}>
                {codes.map((name, index) => <option key={criteria[index]} value={index}>{name}</option>)}
              </select>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <FormulaCard
                title={`Weighted Sum Vector (${selected})`}
                rule="(Aw)ᵢ = Σⱼ aᵢⱼ · wⱼ"
                values={matrix[row].map((value, j) => `(${precise(value)} × ${precise(weights[j])})`).join(' + ')}
                outcome={precise(trace.weightedSums[row])}
              />
              <FormulaCard
                title={`Consistency Vector (${selected})`}
                rule="λᵢ = (Aw)ᵢ / wᵢ"
                values={`${precise(trace.weightedSums[row])} / ${precise(weights[row])}`}
                outcome={precise(trace.consistencyVector[row])}
              />
              <FormulaCard
                title="Lambda Max"
                rule="λmax = Σᵢ λᵢ / n"
                values={`(${vector(trace.consistencyVector, ' + ')}) / ${n}`}
                outcome={precise(result.lambdaMax)}
              />
              <FormulaCard
                title="Consistency Index (CI)"
                rule={gm ? 'CI = max(0, (λmax − n) / (n − 1))' : 'CI = (λmax − n) / (n − 1)'}
                values={gm ? `max(0, (${precise(result.lambdaMax)} − ${n}) / ${n - 1})` : `(${precise(result.lambdaMax)} − ${n}) / ${n - 1}`}
                outcome={precise(result.ci)}
              />
              <FormulaCard
                title="Random Index (RI)"
                rule="RI = nilai tabel Saaty (n = 6)"
                values={`n = ${n}`}
                outcome={precise(trace.ri)}
              >
                Mengacu pada tabel Random Index Saaty untuk {n} kriteria (RI = 1,24).
              </FormulaCard>
              <FormulaCard
                title="Consistency Ratio (CR)"
                rule="CR = CI / RI"
                values={`${precise(result.ci)} / ${precise(trace.ri)}`}
                outcome={precise(result.cr)}
              >
                {result.isValid
                  ? `CR ≤ ${precise(trace.crLimit)}. Pembobotan konsisten dan layak dipertimbangkan untuk aktivasi.`
                  : `CR > ${precise(trace.crLimit)}. Perbaiki pasangan perbandingan sebelum profil dapat diaktifkan.`}
              </FormulaCard>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
