import { useCallback, useEffect, useState } from 'react'

export interface AsyncState<T> { data: T | undefined; loading: boolean; error: string; reload: () => void }

/** Runs a service call when its inputs change; ignores results that arrive late. */
export function useAsync<T>(load: () => Promise<T>, deps: unknown[]): AsyncState<T> {
  const [data, setData] = useState<T>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps)
  useEffect(() => {
    let current = true
    setLoading(true)
    run().then(value => { if (current) { setData(value); setError('') } }).catch(reason => { if (current) setError(reason instanceof Error ? reason.message : 'Request failed') }).finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [run, version])
  const reload = useCallback(() => setVersion(value => value + 1), [])
  return { data, loading, error, reload }
}
