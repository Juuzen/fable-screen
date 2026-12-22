import { Music, Volume2, VolumeX } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { useAssetMeta } from '@/app/library/assetHooks'
import { useBattleStore, useShowStore } from '@/app/store'
import { Button } from '@/shared/ui/Button'
import { Popover } from '@/shared/ui/Popover'

import { Mixer } from '../audio/Mixer'
import { useSetAudio } from './useSetAudio'

/** Silences the player screen at once (music and effects), and back. */
export function MuteButton() {
  const { t } = useTranslation()
  const muted = useBattleStore((s) => s.battle.presentation.audio.muted)
  const setAudio = useSetAudio()
  const Icon = muted ? VolumeX : Volume2
  return (
    <Button
      variant={muted ? 'danger' : 'secondary'}
      aria-pressed={muted}
      aria-label={t('master.liveAudio.mute')}
      title={t('master.liveAudio.muteHint')}
      onClick={() => setAudio({ muted: !muted })}
      className="w-10 px-0!"
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </Button>
  )
}

/** The mixer, named after the music in progress. */
export function LiveAudio() {
  const { t } = useTranslation()
  const playing = useShowStore((s) => s.show.audio.music?.assetId ?? null)
  const current = useAssetMeta(playing)

  return (
    <Popover
      label={t('audio.mixer')}
      title={t('audio.mixerHint')}
      panelClassName="w-[min(28rem,calc(100vw-2rem))]"
      trigger={
        <>
          <Music className="h-4 w-4" aria-hidden="true" />
          <span className="max-w-40 truncate">{current?.name ?? t('audio.mixer')}</span>
        </>
      }
    >
      <Mixer />
    </Popover>
  )
}
