import { useEffect, useState } from 'react'

/**
 * Reads the secret from an emailed link. It comes after the '#', which browsers
 * never send to a server. Afterwards it is removed from the address bar and the
 * browser history.
 */
export function useLinkParams(): URLSearchParams {
  const [params] = useState(() => new URLSearchParams(window.location.hash.slice(1)))
  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState(window.history.state, '', window.location.pathname)
    }
  }, [])
  return params
}
