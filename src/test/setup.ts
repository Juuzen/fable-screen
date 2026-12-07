import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import 'fake-indexeddb/auto'
import { MotionGlobalConfig } from 'motion/react'
import { afterEach } from 'vitest'

import i18n from '@/shared/i18n'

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
