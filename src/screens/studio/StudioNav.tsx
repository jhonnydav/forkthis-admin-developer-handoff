import { Link } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons } from '@/theme/icons'
import './studioChrome.css'

export function StudioNav({ active }: { active: 'queue' | 'presets' | 'catalogue' }) {
  return <nav className="production-nav" aria-label="Production navigation">
    <span className="production-brand"><HugeiconsIcon icon={AppIcons.generate} size={19} aria-hidden /> Content production</span>
    <div className="production-links">
      <Link to="/content/recipes">Content</Link>
      <Link to="/studio" aria-current={active === 'catalogue' || active === 'queue' ? 'page' : undefined}>Image catalogue</Link>
      <Link to="/presets" aria-current={active === 'presets' ? 'page' : undefined}>Presets &amp; flags</Link>
      <Link to="/media">Media library</Link>
    </div>
  </nav>
}
