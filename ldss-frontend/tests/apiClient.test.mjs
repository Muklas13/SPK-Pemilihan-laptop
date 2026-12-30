import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

async function withClient(t, mockFlag, verify) {
  if (mockFlag === undefined) delete process.env.VITE_USE_MOCK
  else process.env.VITE_USE_MOCK = mockFlag
  const values = new Map()
  t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('Unexpected network request')
  })
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  })

  const server = await createServer({
    configLoader: 'runner',
    envFile: false,
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, ws: false, watch: null },
  })
  try {
    const { api } = await server.ssrLoadModule('/src/lib/apiClient.ts')
    await verify(api)
  } finally {
    await server.close()
    delete globalThis.sessionStorage
  }
}

test('the default is API mode and calculate posts an explicit dry-run', async (t) => {
  await withClient(t, undefined, async (api) => {
    assert.equal(api.isMock, false)
    api.selectProfile(7)
    const method = 'GEOMETRIC_MEAN'
    const response = { weightingMethod: method, trace: { ri: 1.24 } }
    const requests = []
    globalThis.fetch = async (url, init) => {
      requests.push({ path: new URL(url, 'http://127.0.0.1').pathname, ...init })
      if (init.method === 'GET' || !init.method) return Response.json({ versions: [] })
      return Response.json(response)
    }
    const pairs = await api.getActivePairs()
    assert.equal(pairs.length, 15)
    assert.ok(pairs.every(({ value }) => value === 1))
    assert.deepEqual(await api.calculateProfile(pairs, method), response)
    const [request] = requests.filter(({ method }) => method === 'POST')
    assert.equal(request.path, '/api/profiles/7/versions')
    assert.deepEqual(JSON.parse(request.body), { pairs, weightingMethod: method, dryRun: true, activate: false })

    await api.saveProfile(pairs, 'COLUMN_MEAN')
    await api.activateProfile(pairs, 'COLUMN_MEAN')
    assert.deepEqual(requests.filter(({ method }) => method === 'POST').slice(1)
      .map(({ body }) => JSON.parse(body))
      .map(({ dryRun, activate }) => [dryRun, activate]), [[false, false], [false, true]])
  })
})

test('explicit dev mock runs the shared engine and leaves its version list intact on preview', async (t) => {
  await withClient(t, 'true', async (api) => {
    assert.equal(api.isMock, true)
    assert.equal((await api.getLaptops()).length, 23)
    const versions = await api.getProfileVersions()
    const pairs = await api.getActivePairs()
    const preview = await api.calculateProfile(pairs, 'GEOMETRIC_MEAN')
    assert.equal(preview.trace.weighting.method, 'GEOMETRIC_MEAN')
    assert.equal(preview.trace.ri, 1.24)
    assert.deepEqual(await api.getProfileVersions(), versions)
    const [profile] = await api.getProfiles()
    const result = await api.recommend(12_000_000, profile.id)
    assert.equal(result.trace.profile.identity.weightingMethod, 'COLUMN_MEAN')
    assert.ok(result.items.length > 0)
    const previewSaw = await api.simulate(12_000_000, (await api.getSimulationProfiles())[0])
    assert.deepEqual(previewSaw.items, result.items)
    assert.equal(previewSaw.id, undefined)
  })
})

test('simulation uses a pinned, read-only request and does not fall back on API failure', async (t) => {
  await withClient(t, undefined, async (api) => {
    const request = { budget: 10_000_000, profileId: 7, profileVersionId: 42, dryRun: true }
    globalThis.fetch = async (url, init) => {
      assert.equal(new URL(url, 'http://127.0.0.1').pathname, '/api/recommendations')
      assert.equal(init.method, 'POST')
      assert.deepEqual(JSON.parse(init.body), request)
      return Response.json({ error: 'Versi aktif berubah.' }, { status: 409 })
    }
    await assert.rejects(api.simulate(request.budget, { id: 7, versionId: 42 }), /Versi aktif berubah/)
  })
})
