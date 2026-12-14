import { HugeiconsIcon } from '@hugeicons/react'
import { Field, Textarea } from '@/components/ui'
import { AppIcons } from '@/theme/icons'
import { SettingsSection } from '@/screens/settings/SettingsSection'

export function ImageSettings({
  houseStyle,
  imageModel,
  onChange,
}: {
  houseStyle: string
  imageModel: string
  onChange: (next: string) => void
}) {
  const n = houseStyle.length
  return (
    <SettingsSection slug="images" title="Images" description="What editors are reminded of when they add artwork.">
      <Field label="Image house style" hint="Shown to editors beside the image field and on bulk import.">
        <Textarea rows={3} value={houseStyle} onChange={(e) => onChange(e.target.value)} />
      </Field>
      <p className="mt-1 text-right text-[11px] tabular-nums text-text-tertiary">
        {n} {n === 1 ? 'character' : 'characters'}
      </p>

      {/* Honest about reach: the setting is a note for people, not a prompt. */}
      <p className="mt-3 flex items-start gap-2 rounded-lg bg-background-warm px-3 py-2 text-[12px] text-text-secondary">
        <HugeiconsIcon icon={AppIcons.info} size={14} strokeWidth={1.8} aria-hidden className="mt-px shrink-0" />
        <span>
          This text is a reminder for people. It doesn’t change generated images — generation always uses the fixed
          house style in AI-IMAGERY.md.
        </span>
      </p>

      <dl className="mt-5 border-t border-border-divider pt-4">
        <dt className="text-[12px] font-semibold text-text-primary">Image model</dt>
        <dd className="mt-0.5 text-[13px] text-text-primary">
          {imageModel === 'unset' ? 'Not set up yet' : imageModel}
        </dd>
        <dd className="mt-1 text-[11px] text-text-tertiary">Set when a real image provider is configured.</dd>
      </dl>
    </SettingsSection>
  )
}
