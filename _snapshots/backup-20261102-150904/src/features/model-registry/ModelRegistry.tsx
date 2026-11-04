import { INFERENCE_KINDS, MODELS, RESOLVED_MODULES, modelCost } from '@/registry'
import type { ModelDef, ModelStatus } from '@/registry'
import { LicenceTag, Panel, Tag } from '@/components/primitives'

/** Operator-facing wording. Accuracy is never shown in the product. */
const STATE_LABEL: Record<ModelStatus, string> = {
  deployed: 'running',
  exported: 'ready to deploy',
  trained: 'needs export',
  degraded: 'degraded',
  absent: 'not built',
}

/** Which modules reference a model, worked out rather than stored. */
const usedBy = new Map<string, string[]>()
for (const mod of RESOLVED_MODULES) {
  for (const cap of mod.capabilities) {
    for (const id of cap.requires) {
      const list = usedBy.get(id) ?? []
      if (!list.includes(mod.name)) list.push(mod.name)
      usedBy.set(id, list)
    }
  }
}

function Rows({ models }: { models: ModelDef[] }) {
  return (
    <div className="tblwrap">
      <table>
        <thead>
          <tr>
            <th>Model</th>
            <th>Inference kind</th>
            <th>Architecture</th>
            <th>Classes</th>
            <th>State</th>
            <th>Cost</th>
            <th>Licence</th>
            <th>Used by</th>
          </tr>
        </thead>
        <tbody>
          {models.map((m) => (
            <tr key={m.id}>
              <td>
                <b>{m.name}</b>
              </td>
              <td>{INFERENCE_KINDS[m.kind].name}</td>
              <td className="n">{m.arch}</td>
              <td className="n">{m.classes.length || <span className="muted">—</span>}</td>
              <td className="n">{STATE_LABEL[m.status]}</td>
              <td className="n">{m.status === 'absent' ? '—' : modelCost(m).toFixed(2)}</td>
              <td>
                {m.licence === 'unknown' ? (
                  <Tag kind="unbuilt">unlicensed</Tag>
                ) : (
                  <LicenceTag licence={m.licence} />
                )}
              </td>
              <td>{usedBy.get(m.id)?.join(', ') ?? <span className="muted">unused</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ModelRegistry() {
  const live = MODELS.filter((m) => m.status !== 'absent')
  const absent = MODELS.filter((m) => m.status === 'absent')
  const unshippable = live.filter((m) => m.licence === 'agpl-3.0' || m.licence === 'research-only')

  return (
    <>
      <div className="shead">
        <div className="ttl">
          <h1>Model registry</h1>
          <p>
            Everything the console can call, and everything a capability is still waiting for.{' '}
            {live.length} usable, {absent.length} absent, {unshippable.length} blocked on licence.
            Add an entry to <code>src/registry/models.ts</code> and the capabilities that need it
            switch themselves on.
          </p>
        </div>
      </div>

      <Panel title="Usable" hint="cost is percent of one appliance per camera-frame">
        <Rows models={live} />
      </Panel>

      <Panel title="Absent" hint="blocks every capability that names it">
        <Rows models={absent} />
      </Panel>

      <Panel title="Ways of running inference" hint="add a kind to support a new one">
        <div className="tblwrap">
          <table>
            <thead>
              <tr>
                <th>Kind</th>
                <th>Consumes</th>
                <th>Emits</th>
                <th>Base cost</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {Object.values(INFERENCE_KINDS).map((k) => (
                <tr key={k.id}>
                  <td>
                    <b>{k.name}</b>
                  </td>
                  <td className="n">{k.consumes}</td>
                  <td className="n">{k.emits}</td>
                  <td className="n">{k.baseCost.toFixed(2)}</td>
                  <td>{k.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  )
}
