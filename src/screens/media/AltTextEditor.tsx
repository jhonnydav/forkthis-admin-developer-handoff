import { LiveMessage, Button, Field, Textarea } from '@/components/ui'

import type { AltDraft } from '@/screens/media/useAltDraft'

/**
 * Alt text is content, not a destructive act, so admins and editors can both
 * change it. Empty is refused here and in the store (`setAssetAlt`).
 */
export function AltTextEditor({ draft }: { draft: AltDraft }) {
  const invalid = draft.dirty && draft.empty
  return (
    <section>
      <Field
        label="Alt text"
        hint="Describe the image for someone who can't see it."
        error={invalid ? 'Alt text is required.' : undefined}
      >
        <Textarea
          rows={3}
          value={draft.text}
          invalid={invalid}
          onChange={(e) => draft.setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              draft.save()
            }
          }}
          className="resize-y"
        />
      </Field>
      <div className="mt-2 flex items-center gap-3">
        <Button variant="secondary" size="sm" disabled={!draft.dirty || draft.empty} onClick={() => draft.save()}>
          Save
        </Button>
        {draft.saved && (
          <LiveMessage as="p" role="status" className="text-[12px] text-text-tertiary">
            Saved
          </LiveMessage>
        )}
      </div>
    </section>
  )
}
