import { Link } from 'react-router-dom'
import { getPlant } from '@/data/plants'

export function Breadcrumbs({ siteId, tail }: { siteId?: string; tail?: string }) {
  const plant = siteId ? getPlant(siteId) : undefined
  return <nav className="crumbs" aria-label="Breadcrumb"><Link to="/">Home</Link>{plant && <><span className="sep">/</span>{tail ? <Link to={`/site/${plant.id}`}>{plant.city}</Link> : <b>{plant.city}</b>}</>}{tail && <><span className="sep">/</span><b>{tail}</b></>}</nav>
}
