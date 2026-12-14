import { useState } from 'react'
import { AppImage } from '@/components/AppImage'
import { Button, Field, Notice, Select } from '@/components/ui'
import { attachImageToDraft } from '@/lib/attachImage'
import { releaseConcept, useConcepts } from '@/lib/concepts'
import { titleFor } from '@/lib/contentDisplay'
import { findConflicts } from '@/lib/photoBrief'
import { assetRef } from '@/models/asset'
import type { ContentItem } from '@/models/content'
import { useAssets } from '@/state/assetStore'
import { useContentItems } from '@/state/contentStore'
import { dishFactsFor } from './dishFacts'

type Dish = Exclude<ContentItem, { kind: 'restaurant' }>

/** Images kept from an idea. Each is checked against a dish before it can be used on it. */
export function ConceptShelf() {
  const concepts = useConcepts()
  const assets = useAssets()
  const dishes = useContentItems().filter((item): item is Dish => item.kind !== 'restaurant' && item.status === 'draft')
  const [picks, setPicks] = useState<Record<string, string>>({})
  const [problem, setProblem] = useState<{ id: string; text: string } | null>(null)
  const [done, setDone] = useState('')
  const shown = concepts.filter(concept => assets.some(asset => asset.id === concept.assetId))
  if (!shown.length && !done) return null

  function link(assetId: string, wording: string) {
    const dish = dishes.find(entry => entry.id === picks[assetId])
    if (!dish) return
    const clashes = findConflicts(wording, dishFactsFor(dish))
    if (clashes.length) { setProblem({ id: assetId, text: clashes.map(clash => clash.message).join(' ') }); return }
    try {
      setDone(attachImageToDraft(dish.id, assetRef(assetId)))
      releaseConcept(assetId)
      setProblem(null)
    } catch (error) { setProblem({ id: assetId, text: error instanceof Error ? error.message : 'Could not attach this photo.' }) }
  }

  return <section className="ig-block" aria-labelledby="concept-title">
    <h3 id="concept-title">Private concepts<small>Not used anywhere until you link one to a dish</small></h3>
    {done && <Notice tone="success">{done}</Notice>}
    <ul className="ig-concepts">
      {shown.map(concept => <li key={concept.assetId}>
        <AppImage src={assetRef(concept.assetId)} alt={concept.wording} className="ig-thumb" />
        <p className="ig-muted">{concept.wording}</p>
        <Field label="Link to a dish" htmlFor={'concept-' + concept.assetId}>
          <Select id={'concept-' + concept.assetId} value={picks[concept.assetId] ?? ''} onChange={event => setPicks(previous => ({ ...previous, [concept.assetId]: event.target.value }))}>
            <option value="">Choose a draft dish</option>
            {dishes.map(dish => <option key={dish.id} value={dish.id}>{titleFor(dish) || 'Untitled'}</option>)}
          </Select>
        </Field>
        {problem?.id === concept.assetId && <Notice tone="warning">{problem.text}</Notice>}
        <Button variant="secondary" disabled={!picks[concept.assetId]} onClick={() => link(concept.assetId, concept.wording)}>Check and add to dish</Button>
      </li>)}
    </ul>
  </section>
}
