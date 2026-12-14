import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  BrandLeakError,
  MAX_REFERENCES,
  MissingReferenceError,
  adoptVariant,
  discardRun,
  discardRunExcept,
  getJobs,
  jobById,
  resetGenerationForTests,
  resumeInterrupted,
  MAX_KEPT_SETS_PER_DISH,
  startRun,
} from '@/state/generationStore'
import { addAsset, adoptAsset, getAssets, resetAssetsForTests } from '@/state/assetStore'
import { isLegalGenTransition, LEGAL_GEN_TRANSITIONS, type GenStatus } from '@/models/generation'
import { composePrompt } from '@/lib/prompt'
import { mockProvider } from '@/lib/imageProvider'

const PROMPT = composePrompt({
  template: 'recipe',
  slots: { dish: 'a lentil soup', components: '1 cup lentils', vessel: 'bowl' },
})

const run = (over: Partial<Parameters<typeof startRun>[0]> = {}) => ({
  kind: 'recipe' as const,
  template: 'recipe' as const,
  slots: { dish: 'a lentil soup' },
  prompt: PROMPT,
  brandNames: ['Chipotle', 'Subway'],
  tags: ['recipe', 'lunch'],
  createdBy: 'admin.user',
  seed: 42,
  ...over,
})

beforeEach(() => {
  resetGenerationForTests()
  resetAssetsForTests()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('the transition table', () => {
  it('has no way back out of a terminal state', () => {
    for (const terminal of ['adopted', 'discarded', 'failed'] as GenStatus[]) {
      expect(LEGAL_GEN_TRANSITIONS[terminal]).toEqual([])
    }
  })

  it('never allows a job to skip generating', () => {
    expect(isLegalGenTransition('queued', 'ready')).toBe(false)
    expect(isLegalGenTransition('queued', 'generating')).toBe(true)
  })
})

describe('a successful run', () => {
  it('produces four provisional variants and nothing in the library', async () => {
    const id = await startRun(run())
    const job = jobById(id)!
    expect(job.status).toBe('ready')
    expect(job.variantIds).toHaveLength(4)
    expect(getAssets()).toHaveLength(4)
    // Nothing reaches the library until a person chooses it — otherwise the
    // library fills with everything that was rejected.
    expect(getAssets().every((a) => a.state === 'provisional')).toBe(true)
  })

  it('records the prompt on every asset as the audit trail', async () => {
    await startRun(run())
    for (const asset of getAssets()) {
      expect(asset.imageSource.kind).toBe('generated')
      if (asset.imageSource.kind === 'generated') {
        expect(asset.imageSource.prompt).toBe(PROMPT)
        expect(asset.imageSource.template).toBe('recipe')
      }
    }
  })
})

describe('failure leaves nothing behind', () => {
  it('removes every partially written asset when a run fails', async () => {
    // The bug shape this exists to prevent: `commitJob` once wrote a content
    // item before checking the transition, leaving an orphan draft. Here the
    // orphans would be blobs the library never displays — invisible as well
    // as permanent.
    await expect(startRun({ ...run(), prompt: 'x' }, AbortSignal.abort())).rejects.toThrow()
    expect(getAssets()).toHaveLength(0)
  })

  it('fails the job with a stated reason rather than leaving it generating', async () => {
    await expect(startRun(run(), AbortSignal.abort())).rejects.toThrow()
    const job = getJobs()[0]
    expect(job.status).toBe('failed')
    expect(job.failureReason).toMatch(/cancelled/i)
    expect(job.variantIds).toEqual([])
  })

  it('refuses a prompt that still names a restaurant, before spending anything', async () => {
    await expect(
      startRun(run({ prompt: `${PROMPT}\nSubject: a Chipotle burrito bowl.` })),
    ).rejects.toBeInstanceOf(BrandLeakError)
    expect(getAssets()).toHaveLength(0)
    expect(getJobs()).toHaveLength(0)
  })
})

describe('adoption', () => {
  it('promotes exactly one variant and deletes the other three', async () => {
    const id = await startRun(run())
    const [chosen] = jobById(id)!.variantIds
    await adoptVariant(id, chosen)

    const remaining = getAssets()
    expect(remaining).toHaveLength(1)
    expect(remaining[0].id).toBe(chosen)
    expect(jobById(id)!.status).toBe('adopted')
    expect(jobById(id)!.adoptedId).toBe(chosen)
  })

  it('refuses a variant belonging to another run', async () => {
    const a = await startRun(run())
    const b = await startRun(run({ seed: 99 }))
    const foreign = jobById(b)!.variantIds[0]
    await expect(adoptVariant(a, foreign)).rejects.toThrow(/does not belong/)
  })

  it('adopting one variant while keeping another leaves both and removes the other two', async () => {
    const id = await startRun(run())
    const [a, b, c, d] = jobById(id)!.variantIds
    await adoptVariant(id, a, [b])
    const remaining = getAssets().map((x) => x.id)
    expect(remaining.sort()).toEqual([a, b].sort())
    expect(remaining).not.toContain(c)
    expect(remaining).not.toContain(d)
    expect(jobById(id)!.status).toBe('adopted')
  })

  it('discarding a ready run with one kept id leaves exactly that asset', async () => {
    const id = await startRun(run())
    const kept = jobById(id)!.variantIds[2]
    await discardRunExcept(id, [kept])
    expect(getAssets().map((x) => x.id)).toEqual([kept])
    expect(jobById(id)!.status).toBe('discarded')
  })

  it('discarding a run removes all four', async () => {
    const id = await startRun(run())
    await discardRun(id)
    expect(getAssets()).toHaveLength(0)
    expect(jobById(id)!.status).toBe('discarded')
  })
})

describe('interruption', () => {
  it('fails jobs stranded mid-flight by a reload and collects their assets', async () => {
    const id = await startRun(run())
    // Simulate a reload during generation: the job is mid-flight and its
    // variants exist. Without repair it stays `generating` forever and the
    // assets are unreachable.
    resetGenerationForTests([{ ...jobById(id)!, status: 'generating' }])

    await resumeInterrupted()

    expect(getJobs()[0].status).toBe('failed')
    expect(getJobs()[0].failureReason).toMatch(/interrupted/i)
    expect(getAssets()).toHaveLength(0)
  })

  it('discards a ready run left behind by a reload, and its variants', async () => {
    // Runs are owned by the studio session that started them. After a reload
    // nothing can reach one, so keeping it would strand four blobs per run.
    const id = await startRun(run())
    await resumeInterrupted()
    expect(jobById(id)!.status).toBe('discarded')
    expect(getAssets()).toHaveLength(0)
  })

  it('keeps a dish’s recent ready set through a reload, so it can be reopened', async () => {
    const id = await startRun(run({ itemId: 'dish_1' }))
    const variants = jobById(id)!.variantIds
    await resumeInterrupted()
    expect(jobById(id)!.status).toBe('ready')
    expect(getAssets().map((a) => a.id).sort()).toEqual([...variants].sort())
  })

  it('discards a dish’s set once it is more than a day old', async () => {
    const id = await startRun(run({ itemId: 'dish_1' }))
    await resumeInterrupted(Date.now() + 25 * 60 * 60 * 1000)
    expect(jobById(id)!.status).toBe('discarded')
    expect(getAssets()).toHaveLength(0)
  })

  it('keeps only the newest sets per dish', async () => {
    const ids: string[] = []
    for (let i = 0; i < 8; i++) ids.push(await startRun(run({ itemId: 'dish_1', seed: i })))
    await resumeInterrupted()
    const ready = getJobs().filter((job) => job.status === 'ready')
    expect(ready).toHaveLength(MAX_KEPT_SETS_PER_DISH)
    expect(ready.map((job) => job.id)).toEqual(ids.slice(-MAX_KEPT_SETS_PER_DISH).reverse())
  })

  it('keeps an adopted variant through a reload', async () => {
    const id = await startRun(run())
    const kept = jobById(id)!.variantIds[0]
    adoptAsset(kept, 'A bowl of lentil soup')
    await adoptVariant(id, kept)
    await resumeInterrupted()
    expect(getAssets().map((a) => a.id)).toEqual([kept])
  })
})

describe('references', () => {
  const refAsset = (id: string) => ({
    id, state: 'library' as const, alt: 'ref', mime: 'image/png', width: 10, height: 10, bytes: 3,
    imageSource: { kind: 'uploaded' as const, filename: 'r.png', rightsConfirmedBy: 'admin', rightsConfirmedAt: 'x' },
    tags: [], createdAt: 'x', createdBy: 'admin',
  })

  it('records the references on the job and on every variant', async () => {
    await addAsset(refAsset('ref_1'), new Blob([new Uint8Array(3)], { type: 'image/png' }))
    const id = await startRun(run({ referenceIds: ['ref_1'] }))
    const job = jobById(id)!
    expect(job.referenceIds).toEqual(['ref_1'])
    const variants = getAssets().filter((a) => job.variantIds.includes(a.id))
    expect(variants).toHaveLength(4)
    for (const v of variants) {
      expect(v.imageSource.kind === 'generated' && v.imageSource.referenceIds).toEqual(['ref_1'])
    }
  })

  it('hands the reference bytes and type to the provider', async () => {
    const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' })
    await addAsset(refAsset('ref_1'), blob)
    const spy = vi.spyOn(mockProvider, 'generate')
    await startRun(run({ referenceIds: ['ref_1'] }))
    expect(spy).toHaveBeenCalledTimes(1)
    const [req] = spy.mock.calls[0]
    expect(req.references).toHaveLength(1)
    expect(req.references![0].mime).toBe('image/png')
    expect(req.references![0].blob.size).toBe(3)
  })

  it('refuses a reference whose bytes are missing before creating a job', async () => {
    const before = getJobs().length
    await expect(startRun(run({ referenceIds: ['nope'] }))).rejects.toBeInstanceOf(MissingReferenceError)
    expect(getJobs()).toHaveLength(before)
  })

  it('refuses more than the maximum', async () => {
    const ids = Array.from({ length: MAX_REFERENCES + 1 }, (_, i) => `ref_${i}`)
    await expect(startRun(run({ referenceIds: ids }))).rejects.toThrow(/at most 3/i)
  })

  it('records no referenceIds when none are given', async () => {
    const id = await startRun(run())
    expect(jobById(id)!.referenceIds).toBeUndefined()
  })
})

describe('duplicate requests', () => {
  it('refuses the same request while it is still being made', async () => {
    const input = { itemId: 'dish_1', kind: 'recipe' as const, template: 'recipe' as const, slots: {}, prompt: 'tomato soup on white', brandNames: [], tags: [], createdBy: 'admin.user' }
    const first = startRun(input)
    const second = await startRun(input).then(() => 'ran', (error: Error) => error.message)
    await first
    expect(second).toMatch(/already being made/)
  })
})
