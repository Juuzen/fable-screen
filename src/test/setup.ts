import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import 'fake-indexeddb/auto'
import { MotionGlobalConfig } from 'motion/react'
import { webcrypto } from 'node:crypto'
import { afterEach } from 'vitest'

import i18n from '@/shared/i18n'

// jsdom has no crypto.subtle, which the .fable import uses to recognise files.
Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true })

// jsdom draws nothing: canvases get no context, and what draws on them must cope.
if (typeof HTMLCanvasElement !== 'undefined') HTMLCanvasElement.prototype.getContext = () => null

// Node shares channels among all its workers: without a name of its own, a file that opens the
// Display could be answered by the Master of another file running at the same time.
const own = `:${webcrypto.randomUUID()}`
const SharedChannel = globalThis.BroadcastChannel
globalThis.BroadcastChannel = class extends SharedChannel {
  constructor(name: string) {
    super(name + own)
  }
}

// Animations complete instantly: tests check end states, not frames.
MotionGlobalConfig.skipAnimations = true

// The whole suite runs in parallel: pages that read IndexedDB can take more than the default
// second to appear on a busy machine.
configure({ asyncUtilTimeout: 4000 })

// Deterministic language in tests.
await i18n.changeLanguage('it')

afterEach(() => {
  cleanup()
})
