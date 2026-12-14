import { Chip } from '@/components/ui'
import { mealCategoryLabels, type MealCategory } from '@/data/seed'
import { SettingsSection } from '@/screens/settings/SettingsSection'

export function NewContent({
  category,
  onChange,
}: {
  category: MealCategory
  onChange: (next: MealCategory) => void
}) {
  return (
    <SettingsSection
      slug="new-content"
      title="New content"
      description="The category a new recipe or fast hack starts with — in the editor and for bulk imports."
    >
      <div role="radiogroup" aria-label="Default category" className="flex flex-wrap gap-1.5">
        {(Object.keys(mealCategoryLabels) as MealCategory[]).map((c) => (
          <Chip key={c} radio selected={category === c} onClick={() => onChange(c)}>
            {mealCategoryLabels[c]}
          </Chip>
        ))}
      </div>
    </SettingsSection>
  )
}
