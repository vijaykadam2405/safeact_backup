import { useSearchParams } from 'react-router-dom'
import { useConsole } from '@/state/console'
import { useSharePolicies } from '@/hooks/data'
import { SharePolicies } from './SharePolicies'
import { ShareRequests } from './ShareRequests'
import { ShareGroups } from './ShareGroups'
import { AccessAuditLog } from './AccessAuditLog'
import { DirectGrants } from './DirectGrants'

const TABS = [
  { id: 'shares', label: 'Shares' }, { id: 'requests', label: 'Requests' }, { id: 'groups', label: 'Groups' },
  { id: 'audit', label: 'Audit' }, { id: 'grants', label: 'Direct grants' },
] as const

/** Everything about letting other plants see this plant's analytics, and nothing beyond it. */
export function SharedAccess() {
  const { siteId, plant } = useConsole()
  const [params, setParams] = useSearchParams()
  const policies = useSharePolicies(siteId)
  const tab = TABS.find(item => item.id === params.get('tab'))?.id ?? 'shares'
  const waiting = (policies.data ?? []).filter(policy => policy.status === 'pending').length
  return <>
    <div className="shead"><div className="ttl"><h1>Shared plant access</h1><p>{plant?.city} · Share read-only analytics with other plants. Other plants never see cameras, streams, credentials or settings.</p></div></div>
    <div className="tabbar" role="tablist" aria-label="Sharing sections">{TABS.map(item => <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} className={tab === item.id ? 'on' : ''} onClick={() => setParams(item.id === 'shares' ? {} : { tab: item.id })}>{item.label}{item.id === 'requests' && waiting ? ` (${waiting})` : ''}</button>)}</div>
    {tab === 'shares' && <SharePolicies />}
    {tab === 'requests' && <ShareRequests />}
    {tab === 'groups' && <ShareGroups />}
    {tab === 'audit' && <AccessAuditLog />}
    {tab === 'grants' && <DirectGrants />}
  </>
}
