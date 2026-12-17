import { studioFetch as fetch } from "@/studio/demoApi";
import { useEffect, useState } from 'react'
import '@fontsource-variable/inter'
import './studio.css'
import StudioApp from './StudioApp'
import { API_BASE } from './types'

export function StudioRoute() {
  // The studio's own requests fail silently, which reads as "no content".
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    fetch(`${API_BASE}/api/health`)
      .then((res) => setOffline(!res.ok))
      .catch(() => setOffline(true))
  }, [])

  return (
    <>
      {offline && (
        <p className="mb-3 rounded-xl border border-orange-200 bg-orange-50 px-4 py-2.5 text-sm text-orange-900">
          The studio service is not running at {API_BASE}. Saved cards and images will not load, and nothing can be generated or saved.
        </p>
      )}
      <StudioApp />
    </>
  )
}
