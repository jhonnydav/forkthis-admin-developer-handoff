import { LiveMessage, Button } from '@/components/ui'
import { Input } from "@/components/ui/Field"
import clsx from 'clsx'

import { POLICY_FIELDS, STRUCTURAL_RULES, unknownPolicyFields } from '@/lib/contentValidation'
import type { ContentItem, ContentKind } from '@/models/content'
import { sameRules } from '@/screens/settings/draft'
import { blockedImpact, impactMessage } from '@/screens/settings/impact'
import { SettingsSection } from '@/screens/settings/SettingsSection'

const GROUPS: { label: string; keys: string[] }[] = [
  { label: 'Text', keys: ['title', 'description', 'category'] },
  { label: 'Image', keys: ['image'] },
  { label: 'Nutrition', keys: ['calories', 'protein', 'carbs', 'fat'] },
]

const KIND_TITLE: Record<ContentKind, string> = {
  recipe: 'Recipe',
  hack: 'Fast hack',
  restaurant: 'Restaurant',
}

export function PublishingRules({
  required,
  stored,
  items,
  onToggle,
  onRemove,
}: {
  required: string[]
  stored: string[]
  items: ContentItem[]
  onToggle: (key: string) => void
  onRemove: (key: string) => void
}) {
  const on = new Set(required)
  const unknown = unknownPolicyFields([...on])
  const impact = sameRules(required, stored) ? null : impactMessage(blockedImpact(items, stored, required))

  return (
    <SettingsSection
      slug="publishing"
      title="Publishing rules"
      description="Fields a recipe or fast hack must have before it can be submitted or published. Restaurants aren't affected."
    >
      <div className="grid gap-4 sm:grid-cols-3">
        {GROUPS.map((g) => (
          <fieldset key={g.label} className="min-w-0">
            <legend className="mb-1.5 text-[12px] font-semibold text-text-secondary">{g.label}</legend>
            <div className="flex flex-col gap-1.5">
              {g.keys.map((key) => (
                <label
                  key={key}
                  className="flex h-9 cursor-pointer items-center gap-2.5 rounded-lg border border-border-default px-3 text-[13px] font-medium text-text-primary hover:bg-background-warm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-focus"
                >
                  <Input unstyled
                    type="checkbox"
                    checked={on.has(key)}
                    onChange={() => onToggle(key)}
                    className="size-4 shrink-0 accent-control-on outline-none"
                  />
                  {POLICY_FIELDS[key].label}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      {impact && (
        <LiveMessage as="p"
          role="status"
          className={clsx(
            'mt-4 rounded-lg px-3 py-2 text-[12px]',
            impact.tone === 'attention'
              ? 'bg-status-review-fill font-semibold text-status-review-text'
              : 'bg-background-warm text-text-secondary',
          )}
        >
          {impact.text}
        </LiveMessage>
      )}

      {unknown.length > 0 && (
        <div className="mt-4 rounded-lg bg-status-review-fill px-3 py-2 text-[12px] text-status-review-text">
          <p className="font-semibold">
            {unknown.length === 1 ? 'This saved rule isn’t a field' : 'These saved rules aren’t fields'} the console
            can check, so {unknown.length === 1 ? 'it does' : 'they do'} nothing:
          </p>
          <ul className="mt-1.5 flex flex-col gap-1">
            {unknown.map((key) => (
              <li key={key} className="flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate font-mono">{key}</code>
                <Button variant="ghost" size="sm" onClick={() => onRemove(key)} aria-label={`Remove ${key}`}>
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-5 border-t border-border-divider pt-4">
        <h3 className="text-[13px] font-semibold text-text-primary">Always required</h3>
        <p className="mt-0.5 text-[12px] text-text-tertiary">Part of what each kind is. These can’t be switched off.</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          {(Object.keys(STRUCTURAL_RULES) as ContentKind[]).map((kind) => (
            <div key={kind} className="min-w-0">
              <p className="mb-1 text-[12px] font-semibold text-text-secondary">{KIND_TITLE[kind]}</p>
              <ul aria-label={`Always required for ${KIND_TITLE[kind]}`} className="flex flex-col gap-0.5 text-[12px] text-text-secondary">
                {STRUCTURAL_RULES[kind].map((r) => (
                  <li key={r.key}>{r.label}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </SettingsSection>
  )
}
