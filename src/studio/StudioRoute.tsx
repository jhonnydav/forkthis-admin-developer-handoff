import { studioFetch as fetch } from "@/studio/demoApi";
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import '@fontsource-variable/inter'
import './studio.css'
import StudioApp from './StudioApp'
import { API_BASE } from './types'

export function StudioRoute() {
  // The studio's own requests fail silently, which reads as "no content".
  const navigate = useNavigate()
  const location = useLocation()
  const createRequested=new URLSearchParams(location.search).get("create")==="1"
  const exitCreator=()=>{const next=new URLSearchParams(location.search);if(next.has("create")||next.has("edit")){next.delete("create");next.delete("edit");navigate({pathname:"/content",search:next.toString()},{replace:true})}}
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
      <StudioApp startInCreator={createRequested} onExitCreator={exitCreator} onSubmittedToReview={id=>navigate(`/review/${encodeURIComponent(id)}`,{state:{fromCreation:true}})} />
    </>
  )
}
