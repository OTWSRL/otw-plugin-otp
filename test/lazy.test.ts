import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// A site imports the plugin's entry when it boots, and its admin entry with every admin screen.
// Whatever they import comes along. So the engine, the code that keeps secrets, the tables, the
// authenticator-app maths, the QR code and the admin's screens are imported inside functions: they
// load with the first sign-in, OTP screen or form's code. This keeps it so.
const source = (file: string) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')
const imports = (file: string) =>
  [...source(file).matchAll(/^import (type )?[^'"]*?from '([^']+)'/gms)]
    .filter(([, typeOnly]) => !typeOnly)
    .map(([, , from]) => from ?? '')

const HEAVY = [
  './engine',
  './secrets',
  './section',
  './totp',
  './schema',
  './qr',
  './admin-screens',
]

describe('what the plugin loads before it’s used', () => {
  it('its entry: the SDK, the channels and providers its registries hold, and names', () => {
    expect(imports('index.tsx')).toEqual([
      '@otwdesign/sdk',
      'drizzle-orm',
      './channels',
      './migrations',
      './names',
      './sms',
      './whatsapp',
    ])
  })

  it('its admin entry: names, paths and the menu', () => {
    expect(imports('admin.tsx')).toEqual(['@otwdesign/sdk', './index', './names'])
  })

  it('nothing an entry imports reaches the engine, the secrets or the screens', () => {
    const seen = new Set<string>()
    const walk = (file: string) => {
      for (const from of imports(file)) {
        if (!from.startsWith('./') || seen.has(from)) continue
        seen.add(from)
        walk(`${from.slice(2)}.${from === './index' ? 'tsx' : 'ts'}`)
      }
    }
    walk('index.tsx')
    walk('admin.tsx')
    for (const module of HEAVY) expect(seen, module).not.toContain(module)
    expect(imports('names.ts')).toEqual([])
  })

  it('they’re imported inside a function instead', () => {
    const entry = source('index.tsx')
    for (const module of ['./engine', './secrets', './section']) {
      expect(entry).toContain(`import('${module}')`)
    }
    expect(source('admin.tsx')).toContain("import('./admin-screens')")
  })
})
