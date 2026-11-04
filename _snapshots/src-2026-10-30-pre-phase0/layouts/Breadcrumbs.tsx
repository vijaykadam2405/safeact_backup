import { Link } from 'react-router-dom'
import { PLANTS } from '@/registry/fleet'

export function Breadcrumbs({ siteId, tail }: { siteId?: string; tail?: string }) {
  const plant = PLANTS.find(item => item.id === siteId)
  return <nav className="crumbs" aria-label="Breadcrumb"><Link to="/">Home</Link>{plant && <><span className="sep">/</span>{tail ? <Link to={`/site/${plant.id}`}>{plant.city}</Link> : <b>{plant.city}</b>}</>}{tail && <><span className="sep">/</span><b>{tail}</b></>}</nav>
}
