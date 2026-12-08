import { useTranslation } from 'react-i18next'

import { isInCrisis, isKnockedOut, type Combatant } from '@/domain'
import { useAssetUrl } from '@/infra/assets/assetResolver'

import type { PartySlotVariant } from './hudLayout'
import { PlaceholderPortrait } from './PlaceholderPortrait'
import { ResourceGauge } from './ResourceGauge'
import { StateTag } from './StateTag'
import { StatusIcons } from './StatusIcons'

type Props = { combatant: Combatant; height: number; variant: PartySlotVariant }

/**
 * One party member in the right-hand column (inspired by modern 2D JRPGs).
 * - card: portrait as background, name plate on top, statuses below it, HP/MP gauges at the bottom.
 * - row: for large parties; portrait in a box on the left with the statuses over its foot,
 *   name and gauges on the right, at the same type sizes.
 */
export function PartySlot({ combatant, height, variant }: Props) {
  const { t } = useTranslation()
  const portraitUrl = useAssetUrl(combatant.portraitAssetId)
  const spriteUrl = useAssetUrl(combatant.spriteAssetId)
  const imageUrl = portraitUrl ?? spriteUrl
  const ko = isKnockedOut(combatant)
  const crisis = isInCrisis(combatant)

  const nameColour = ko ? 'text-red-400' : crisis ? 'text-amber-300' : 'text-white'
  const frame = ko ? 'ring-red-500/70' : crisis ? 'ring-amber-400 slot-crisis' : 'ring-white/35'

  const portrait = (
    <div className={`absolute inset-0 ${ko ? 'brightness-50 grayscale' : ''}`}>
      {imageUrl ? (
        <img
          src={imageUrl}
          alt=""
          draggable={false}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <PlaceholderPortrait name={combatant.name} side={combatant.side} />
      )}
    </div>
  )

  const gauges = (layout: 'stacked' | 'compact') => (
    <>
      <ResourceGauge
        kind="hp"
        label={t('display.hp')}
        value={combatant.hp}
        max={combatant.maxHp}
        layout={layout}
      />
      {combatant.maxMp > 0 && (
        <ResourceGauge
          kind="mp"
          label={t('display.mp')}
          value={combatant.mp}
          max={combatant.maxMp}
          layout={layout}
        />
      )}
    </>
  )

  return (
    <article
      data-testid={`party-slot-${combatant.id}`}
      data-state={ko ? 'ko' : crisis ? 'crisis' : 'ok'}
      data-variant={variant}
      aria-label={combatant.name}
      className={`relative w-full shrink-0 overflow-hidden rounded-lg bg-slate-900 ring-2 ${frame}`}
      style={{ height }}
    >
      {variant === 'card' ? (
        <>
          {portrait}

          {/* Name plate */}
          <header className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-linear-to-b from-slate-950/90 to-slate-950/40 px-3 py-1.5">
            <span className={`font-display truncate text-2xl font-bold ${nameColour}`}>
              {combatant.name}
            </span>
            <StateTag combatant={combatant} />
          </header>

          {/* Statuses */}
          <div className="absolute inset-x-3 top-12">
            <StatusIcons statuses={combatant.statuses} size={30} />
          </div>

          {/* Gauges */}
          <footer className="absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-linear-to-t from-slate-950 via-slate-950/90 to-transparent px-3 pt-6 pb-2.5">
            {gauges('stacked')}
          </footer>
        </>
      ) : (
        <div className="flex h-full">
          {/* Portrait box, statuses over its foot */}
          <div className="relative w-[34%] shrink-0 border-r border-white/15">
            {portrait}
            <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-slate-950/90 to-transparent px-1.5 pt-4 pb-1.5">
              <StatusIcons statuses={combatant.statuses} size={22} wrap />
            </div>
          </div>

          {/* Name and gauges */}
          <div className="flex min-w-0 flex-1 flex-col justify-between bg-slate-950/70 px-2.5 pt-1 pb-1.5">
            <header className="flex items-center justify-between gap-2">
              <span className={`font-display truncate text-xl leading-6 font-bold ${nameColour}`}>
                {combatant.name}
              </span>
              <StateTag combatant={combatant} size="sm" />
            </header>
            <div className="flex flex-col gap-1">{gauges('compact')}</div>
          </div>
        </div>
      )}
    </article>
  )
}
