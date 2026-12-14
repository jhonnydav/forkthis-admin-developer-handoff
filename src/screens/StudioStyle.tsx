import { useSettings } from '@/state/settingsStore'
import { composePrompt } from '@/lib/prompt'
import { StudioTabs } from '@/screens/studio/StudioTabs'
import { Panel } from '@/components/ui'

const RULES: { title: string; body: string }[] = [
  {
    title: 'One dish, one vessel',
    body: 'Exactly one honest portion in a single matte warm-white bowl or plate. Bowls are shot from above; plates at 45°.',
  },
  {
    title: 'Soft daylight from the upper left',
    body: 'Calm and warm, gentle falloff. No flash, rim light or hard highlights.',
  },
  {
    title: 'Pale wood or warm linen',
    body: 'A natural surface. No black slate, marble or dark moody boards.',
  },
  {
    title: 'Survives a crop',
    body: 'Native 4:3 with room to spare, so the 1:1 list crop and the 16:9 banner crop still show the whole dish.',
  },
  {
    title: 'Nothing that is not food',
    body: 'No people, hands, logos, brand marks, text or numerals. A chain’s name is replaced by its cuisine before anything is sent.',
  },
  {
    title: 'A person decides',
    body: 'Nothing publishes without review. Whoever uses an image confirms fidelity, portion and artifacts first, and writes the alt text.',
  },
]

/**
 * What every image follows, in one place. The rules used to live in a brief
 * and in a locked "House style" chip inside the per-item dialog; a person
 * who wanted to know *why* a result looked the way it did had to find both.
 * Read-only on purpose: these are not settings.
 */
export function StudioStyle() {
  const { imageHouseStyle } = useSettings()
  const example = composePrompt({
    template: 'recipe',
    slots: { dish: 'Lemon herb salmon', components: '150 g salmon fillet, 100 g roast potatoes', vessel: 'plate' },
    references: 0,
  })
  return (
    <div>
      <header className="mb-4">
        <h1 className="text-[32px] font-medium leading-tight tracking-[-0.045em] text-brand-navy">Studio</h1>
        <p className="mt-1 max-w-[68ch] text-[13px] leading-relaxed text-text-secondary">
          The house style every generated image follows. Only the dish, its components and the
          vessel can change from one image to the next.
        </p>
      </header>

      <StudioTabs />

      <section className="mb-6 rounded-2xl bg-primary-soft px-5 py-5 sm:px-6">
        <h2 className="text-[20px] font-medium tracking-[-0.02em] text-brand-navy">The ForkThis image style</h2>
        <p className="mt-1 max-w-[64ch] text-[13px] leading-relaxed text-text-secondary">Honest portions, natural light and a consistent setting. Review every image before it is used.</p>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="space-y-3 lg:col-span-3">
          {imageHouseStyle.trim().length > 0 && (
            <Panel padding="md" className="border-0 shadow-raised">
              <p className="text-[12px] font-semibold text-text-secondary">
                Your house note (Settings)
              </p>
              <p className="mt-1 text-[14px] leading-relaxed text-text-primary">{imageHouseStyle}</p>
            </Panel>
          )}
          <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {RULES.map((r, i) => (
              <li key={r.title}>
                <Panel padding="md" className="h-full border-0 shadow-raised">
                  <span
                    aria-hidden
                    className="mb-2 flex size-6 items-center justify-center rounded-full bg-icon-well text-[11px] font-bold tabular-nums text-icon-well-ink"
                  >
                    {i + 1}
                  </span>
                  <h2 className="text-[14px] font-bold text-text-primary">{r.title}</h2>
                  <p className="mt-1 text-[12px] leading-relaxed text-text-secondary">{r.body}</p>
                </Panel>
              </li>
            ))}
          </ol>
        </div>

        <Panel padding="md" className="border-0 shadow-raised lg:col-span-2">
          <h2 className="text-[14px] font-bold text-text-primary">The exact prompt, for an example</h2>
          <p className="mb-2 mt-1 text-[12px] leading-relaxed text-text-secondary">
            This example combines the house style with a dish, its components and a vessel.
          </p>
          <pre className="max-h-[28rem] overflow-y-auto whitespace-pre-wrap rounded-xl bg-background-warm p-3 text-[11px] leading-relaxed text-text-secondary">
            {example}
          </pre>
        </Panel>
      </div>
    </div>
  )
}
