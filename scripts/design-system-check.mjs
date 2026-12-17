#!/usr/bin/env node
import ts from 'typescript'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const walk = path => readdirSync(path, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(join(path, entry.name)) : [join(path, entry.name)])
const primitives = new Set(['src/components/ui/Button.tsx', 'src/components/ui/Field.tsx', 'src/components/ui/Dialog.tsx', 'src/components/ui/ModalSurface.tsx', 'src/components/ui/Feedback.tsx'])
const vendored = new Set(['src/components/ui/file-upload.tsx'])
const problems = []
let files = 0
let controls = 0
for (const file of walk('src').filter(path => path.endsWith('.tsx') && !path.endsWith('.test.tsx'))) {
  if (vendored.has(file)) continue
  // ForkStudio has its own control layer.
  if (file.startsWith('src/studio/')) continue
  const source = readFileSync(file, 'utf8')
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  files++
  const visit = node => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const name = node.tagName.getText(tree)
      if (['Button', 'Input', 'Textarea', 'Select', 'Checkbox', 'Switch', 'IconButton'].includes(name)) controls++
      if (!primitives.has(file) && ['button', 'input', 'textarea', 'select', 'dialog'].includes(name)) {
        const line = tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1
        problems.push(file + ':' + line + ': use the shared ' + name + ' primitive')
      }
      if (!primitives.has(file) && ['div', 'p', 'span'].includes(name)) {
        const role = node.attributes.properties.find(attr => ts.isJsxAttribute(attr) && attr.name.getText(tree) === 'role')?.initializer
        if (role && ts.isStringLiteral(role) && ['alert', 'status'].includes(role.text)) problems.push(file + ': use LiveMessage or Notice for announcements')
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
}
const css = readFileSync('src/styles/tokens.css', 'utf8')
const tokenSource = readFileSync('src/theme/tokens.ts', 'utf8')
const colorBlock = tokenSource.match(/export const COLORS = \{[\s\S]*?\n\}/)?.[0] ?? ''
const cssRoles = new Map([...css.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6});/g)].map(match => [match[1], match[2].toLowerCase()]))
for (const match of colorBlock.matchAll(/\n\s*(\w+):\s*'(#[0-9a-fA-F]{6})'/g)) {
  const role = match[1].replace(/[A-Z]/g, letter => '-' + letter.toLowerCase())
  if (cssRoles.has(role) && cssRoles.get(role) !== match[2].toLowerCase()) problems.push('CSS/TypeScript color mismatch: ' + role)
}
const shared = readFileSync('src/styles/components.css', 'utf8')
for (const token of ['--ui-action:', '--ui-focus:', '--ui-control-border:', '--ui-radius-md:', '--ui-space-4:', '--ui-motion-fast:']) if (!shared.includes(token)) problems.push('Missing component token ' + token)
for (const state of [':focus-visible', ':disabled', '[readonly]', '[aria-invalid=true]', '[aria-busy=true]', 'prefers-reduced-motion', 'forced-colors']) if (!shared.includes(state)) problems.push('Missing shared state: ' + state)
if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
console.log('Design-system contract passed: ' + files + ' source components, ' + controls + ' shared control usages; color parity and state rules verified.')
