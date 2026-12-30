import { useCallback, useEffect, useRef, useState } from 'react'
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const request = useRef(0)
  const run = useCallback(() => {
    const current = ++request.current
    setLoading(true); setError('')
    fn().then((next) => { if (request.current === current) setData(next) })
      .catch((e: Error) => { if (request.current === current) setError(e.message) })
      .finally(() => { if (request.current === current) setLoading(false) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  useEffect(() => {
    run()
    return () => { request.current++ }
  }, [run])
  return { data, error, loading, reload: run }
}
