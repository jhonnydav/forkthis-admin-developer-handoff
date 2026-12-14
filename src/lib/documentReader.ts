import type { ContentKind } from '@/models/content'
import type { ExtractedField, ImportCandidate } from '@/models/ingestion'

/** Read locally. PDF text is preferred; scanned pages and images use OCR. */
export async function readDocument(file: File, kind: ContentKind, onProgress?: (progress: number, stage: 'reading' | 'recognising' | 'mapping') => void): Promise<{ candidates: ImportCandidate[]; pages: number }> {
  if (file.size > 25 * 1024 * 1024) throw new Error('Please choose a file smaller than 25 MB.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const isPdf = bytes.length >= 5 && String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-'
  const isImage = (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) ||
    (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47)
  if (!isPdf && !isImage) throw new Error('Choose a valid PDF, JPEG or PNG file.')

  const texts: string[] = []
  let worker: Awaited<ReturnType<typeof import('tesseract.js')['createWorker']>> | undefined
  const recognise = async (input: HTMLCanvasElement | File) => {
    onProgress?.(0, 'recognising')
    if (!worker) worker = await (await import('tesseract.js')).createWorker('eng')
    return (await worker.recognize(input)).data.text
  }
  try {
    if (isPdf) {
      const pdfjs = await import('pdfjs-dist')
      const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
      const loading = pdfjs.getDocument({ data: bytes })
      const document = await loading.promise
      try {
        if (document.numPages > 20) throw new Error('Please upload a PDF with 20 pages or fewer.')
        for (let number = 1; number <= document.numPages; number++) {
          onProgress?.((number - 1) / document.numPages, 'reading')
          const page = await document.getPage(number)
          const content = await page.getTextContent()
          let text = content.items.map((item) => 'str' in item ? `${item.str}${item.hasEOL ? '\n' : ' '}` : '').join('').trim()
          if (text.length < 20) {
            const viewport = page.getViewport({ scale: 1.5 })
            if (viewport.width * viewport.height > 20_000_000) throw new Error('A page is too large to process. Try a smaller scan.')
            const canvas = window.document.createElement('canvas')
            canvas.width = Math.ceil(viewport.width)
            canvas.height = Math.ceil(viewport.height)
            await page.render({ canvas, viewport }).promise
            text = await recognise(canvas)
          }
          texts.push(text)
          onProgress?.(number / document.numPages, 'reading')
        }
      } finally { await loading.destroy() }
    } else texts.push(await recognise(file))
  } finally { if (worker) await worker.terminate() }

  onProgress?.(1, 'mapping')
  return { candidates: candidatesFromPages(texts, kind), pages: texts.length }
}

/** Split only on explicit recipe headings; uncertain layouts stay together for human review. */
export function candidatesFromPages(pages: string[], kind: ContentKind): ImportCandidate[] {
  const candidates: ImportCandidate[] = []
  for (const [index, page] of pages.entries()) {
    const blocks = kind === 'recipe' ? page.split(/(?=^\s*recipe\s*(?:\d+\s*)?[:-]\s*\S)/im) : [page]
    for (const block of blocks) {
      const sourceText = block.trim()
      if (!sourceText) continue
      const text = sourceText.replace(/^\s*recipe\s*(?:\d+\s*)?[:-]\s*/i, '')
      candidates.push({ id: `candidate-${candidates.length + 1}`, selected: true, sourcePage: index + 1, sourceText, fields: fieldsFromText(text, kind).map((field) => ({ ...field, sourcePage: index + 1 })) })
    }
  }
  if (!candidates.length) throw new Error('No readable text found. Try a clearer image or PDF.')
  return candidates
}

/** Mapping is deliberately conservative: never invent a value from a filename. */
export function fieldsFromText(input: string, kind: ContentKind): ExtractedField[] {
  const text = input.trim()
  if (!text) throw new Error('No readable text found. Try a clearer image or PDF.')
  const lines = text.split(/\n+/).map((line) => line.trim()).filter(Boolean)
  const title = lines[0].slice(0, 150)
  const calories = text.match(/(?:calories|energy)\s*[:-]?\s*(\d{1,4})|\b(\d{1,4})\s*kcal\b/i)
  const fields: ExtractedField[] = [
    { field: kind === 'restaurant' ? 'name' : 'title', value: title, confidence: 0.5, sourcePage: 1, snippet: title },
  ]
  if (kind !== 'restaurant') {
    if (calories) fields.push({ field: 'calories', value: calories[1] ?? calories[2], confidence: 0.5, snippet: calories[0] })
    for (const name of ['protein', 'carbs', 'fat'] as const) {
      const match = text.match(new RegExp(`\\b${name}\\s*[:\\-]?\\s*(\\d+(?:\\.\\d+)?)\\s*g?\\b`, 'i'))
      if (match) fields.push({ field: name, value: match[1], confidence: 0.5, snippet: match[0] })
    }
    if (kind === 'recipe') {
      const section = (heading: RegExp) => {
        const start = lines.findIndex((line) => heading.test(line))
        if (start < 0) return ''
        const found: string[] = []
        for (const line of lines.slice(start + 1)) {
          if (/^(ingredients|directions|instructions|method|steps|nutrition)\s*:?[\s]*$/i.test(line)) break
          found.push(line.replace(/^\s*(?:[•*-]|\d+[.)])\s*/, ''))
        }
        return found.join('\n').trim()
      }
      for (const [field, value] of [['ingredients', section(/^ingredients\s*:?$/i)], ['steps', section(/^(directions|instructions|method|steps)\s*:?$/i)]] as const) {
        if (value) fields.push({ field, value, confidence: 0.5 })
      }
    }
  }
  return fields
}
