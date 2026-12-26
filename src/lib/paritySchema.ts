export const isId = (v: unknown): v is string => typeof v === 'string' && /^parity-[a-z0-9][a-z0-9-]{0,62}$/.test(v)
const txt = (v: unknown): v is string => typeof v === 'string' && v.length <= 2048
const list = (v: unknown) => Array.isArray(v) && v.length <= 100 && v.every(txt)
export const plain = (o: unknown): o is Record<string,unknown> => !!o && typeof o === 'object' && !Array.isArray(o)
export function validDish(x: unknown): x is Record<string, unknown> & {id:string} {
  if (!plain(x) || !isId(x.id) || !['recipe','hack'].includes(String(x.kind)) || x.status !== 'published' || !txt(x.title) || !x.title.trim() || !txt(x.description)) return false
  if (x.restaurant !== null && !txt(x.restaurant)) return false
  if (x.imageUrl !== null && (typeof x.imageUrl !== 'string' || !/^http:\/\/127\.0\.0\.1:5294\/img\/figma-2026-10\/[a-f0-9]{5}-1024\.webp$/.test(x.imageUrl))) return false
  if (!plain(x.nutrition)) return false
  const n = x.nutrition
  if (Object.keys(n).length !== 4 || !['calories','proteinG','carbsG','fatG'].every(k => n[k] === null || (typeof n[k] === 'number' && Number.isFinite(n[k]) && n[k] >= 0))) return false
  return Object.keys(x).length === 12 && [x.tags,x.ingredients,x.order,x.steps].every(list)
}

