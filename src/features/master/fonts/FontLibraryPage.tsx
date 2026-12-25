import { useTranslation } from 'react-i18next'

import { fontAssetRef, type AssetMeta } from '@/domain'
import { BUILTIN_FONTS } from '@/features/display'

import { AssetShelf } from '../assets/AssetShelf'
import { LibraryBlock, LibraryPage } from '../assets/LibraryPage'
import { FontSample } from './FontSample'

function UploadedFont({ asset }: { asset: AssetMeta }) {
  return <FontSample fontId={fontAssetRef(asset.id)} className="px-3 text-center text-2xl" />
}

/** The fonts the scene texts can use: those shipped with the app, and the GM's own. */
export function FontLibraryPage() {
  const { t } = useTranslation()
  return (
    <LibraryPage title={t('fonts.title')} intro={t('fonts.intro')}>
      <AssetShelf
        role="font"
        title={t('fonts.uploaded')}
        hint={t('fonts.uploadedHint')}
        Preview={UploadedFont}
      />
      <LibraryBlock title={t('fonts.builtin')} hint={t('fonts.builtinHint')}>
        <ul className="grid gap-3 sm:grid-cols-2">
          {BUILTIN_FONTS.map((font) => (
            <li key={font.id} aria-label={font.name} className="card flex flex-col gap-2 p-4">
              <FontSample fontId={font.id} className="text-3xl" />
              <span className="text-xs text-muted">{font.name}</span>
            </li>
          ))}
        </ul>
      </LibraryBlock>
    </LibraryPage>
  )
}
