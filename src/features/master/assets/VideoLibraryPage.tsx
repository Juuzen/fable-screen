import { useTranslation } from 'react-i18next'

import { AssetShelf } from './AssetShelf'
import { LibraryPage } from './LibraryPage'

/** Backgrounds, the videos of the effects, and the art uploaded from the sheets. */
export function VideoLibraryPage() {
  const { t } = useTranslation()
  return (
    <LibraryPage title={t('master.videoLibrary.title')} intro={t('master.videoLibrary.intro')}>
      <AssetShelf
        role="background"
        title={t('master.videoLibrary.backgrounds')}
        hint={t('master.videoLibrary.backgroundsHint')}
      />
      <AssetShelf role="effect" title={t('master.videoLibrary.effectVideos')} />
      <AssetShelf role="overlay" title={t('ambience.shelf')} hint={t('ambience.shelfHint')} />
      <AssetShelf
        role="art"
        title={t('master.videoLibrary.art')}
        hint={t('master.videoLibrary.artHint')}
      />
    </LibraryPage>
  )
}
