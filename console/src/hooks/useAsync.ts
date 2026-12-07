import { useCallback, useEffect, useRef, useState } from 'react'

export interface AsyncState<T> { data: T | undefined; loading: boolean; error: string; reload: () => void }

/** Runs a service call when its inputs change; ignores results that arrive late. */
export function useAsync<T>(load: () => Promise<T>, deps: unknown[]): AsyncState<T> {
  const [data, setData] = useState<T>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const prevDeps = useRef<unknown[] | null>(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps)
  useEffect(() => {
    const depsChanged = prevDeps.current !== null && (
      prevDeps.current.length !== deps.length
      || prevDeps.current.some((val, index) => !Object.is(val, deps[index]))
    )
    prevDeps.current = deps
    let current = true
    setLoading(true)
    setError('')
    if (depsChanged) setData(undefined)
    run().then(value => { if (current) { setData(value); setError('') } }).catch(reason => { if (current) setError(reason instanceof Error ? reason.message : 'Request failed') }).finally(() => { if (current) setLoading(false) })
    return () => { current = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, version])
  const reload = useCallback(() => setVersion(value => value + 1), [])
  return { data, loading, error, reload }
}
