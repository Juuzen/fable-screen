import { useState, type SyntheticEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { FABULA_LICENSE_URL } from '@/app/platform/desktop'

import { LibraryBlock } from '../assets/LibraryPage'

/** What is copied in the code (kept by hand in public/), then what the build finds in npm. */
const COMPONENT_LICENSES = [
  'licenses/pixelfx.txt',
  'licenses/credit-valley.txt',
  'licenses/fabula-ultima-icons.txt',
  'licenses/style-fonts.txt',
  'licenses/libraries.md',
]

async function readText(path: string): Promise<string> {
  const response = await fetch(path)
  // A server may answer a missing file with the page itself: the dev server does.
  const isPage = response.headers.get('content-type')?.startsWith('text/html')
  if (!response.ok || isPage) throw new Error(`Cannot read ${path}`)
  return response.text()
}

/** The licenses of what the app is made of, read from the app's own files when opened. */
function ComponentLicenses() {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const load = (event: SyntheticEvent<HTMLDetailsElement>) => {
    if (!event.currentTarget.open || text) return
    Promise.all(COMPONENT_LICENSES.map(readText)).then(
      (texts) => setText(texts.join('\n\n')),
      () => setText(t('license.componentsFailed')),
    )
  }
  return (
    <details onToggle={load} className="text-sm text-soft">
      <summary className="cursor-pointer text-muted hover:text-ink-soft">
        {t('license.components')}
      </summary>
      <pre
        tabIndex={0}
        aria-label={t('license.components')}
        className="mt-3 max-h-96 overflow-auto rounded-md bg-sunken/60 p-4 text-xs whitespace-pre-wrap"
      >
        {text}
      </pre>
    </details>
  )
}

/** The notices required by the Fabula Ultima Third-Party Tabletop License (section 6). */
export function LicenseBlock() {
  const { t } = useTranslation()
  return (
    <LibraryBlock title={t('license.title')}>
      <div className="flex max-w-prose flex-col gap-3 text-sm text-soft">
        <p>{t('license.notice')}</p>
        <p>{t('license.requires')}</p>
        <p>{t('license.ai')}</p>
        <p>
          {t('license.read')}{' '}
          <a
            href={FABULA_LICENSE_URL}
            target="_blank"
            rel="noreferrer"
            className="break-all text-accent-ink underline underline-offset-4"
          >
            {FABULA_LICENSE_URL}
          </a>
        </p>
      </div>
      <ComponentLicenses />
    </LibraryBlock>
  )
}
