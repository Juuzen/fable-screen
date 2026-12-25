import { useId, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { useShowDefaults, useUnits } from '@/app/library/hooks'
import { library } from '@/app/library/library'
import {
  DEFAULT_SHOW_DEFAULTS,
  EncounterSchema,
  resetLayout,
  setEffect,
  type Encounter,
  type SceneLayout,
  type Unit,
  type UnitId,
} from '@/domain'
import { TextField } from '@/shared/ui/fields'

import { SELECT } from '../action/pickers'
import { AssetPicker } from '../assets/AssetPicker'
import { AudioSection } from '../audio/AudioSection'
import { IntroField } from '../audio/IntroField'
import { EffectsPicker } from '../effects/EffectsPicker'
import { useAutosave } from '../library/useAutosave'
import { SaveIndicator } from '../library/SaveIndicator'
import { SceneLayoutEditor } from './layout/SceneLayoutEditor'
import { EnemyRow, PartyPicker } from './EncounterLineup'
import { LayoutSection } from './LayoutSection'
import { LoadSceneButton } from './LoadSceneButton'
import { SceneActions } from './SceneActions'
import { PICTURE_FADE_CHOICES } from './secondsChoices'
import { SecondsSelect } from './SecondsSelect'
import { TransitionSelect } from './TransitionSelect'

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 border-t border-slate-800 pt-6">
      <h3 id={id} className="font-heading text-lg font-semibold tracking-wide text-slate-100">
        {title}
      </h3>
      {children}
    </section>
  )
}

type Props = {
  scene: Encounter
  autoFocusName?: boolean
  onDeleted: () => void
  onLoaded: (missing: number) => void
}

/** Editor for one prepared encounter. Saves by itself once it has a name. */
export function EncounterEditor({ scene, autoFocusName, onDeleted, onLoaded }: Props) {
  const { t } = useTranslation()
  const defaults = useShowDefaults() ?? DEFAULT_SHOW_DEFAULTS
  const partyRows = useUnits('party')
  const bestiaryRows = useUnits('enemy')
  const party = useMemo(() => partyRows ?? [], [partyRows])
  const bestiary = useMemo(() => bestiaryRows ?? [], [bestiaryRows])
  const [draft, setDraft] = useState(() => ({
    name: scene.name,
    partyUnitIds: scene.partyUnitIds,
    enemies: scene.enemies,
    backgroundAssetId: scene.backgroundAssetId,
    audio: scene.audio,
    intro: scene.intro,
    effects: scene.effects,
    transition: scene.transition,
    layout: scene.layout,
    fadeSeconds: scene.fadeSeconds,
  }))
  const [editingLayout, setEditingLayout] = useState(false)
  const set = (changes: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...changes }))
  // A file deleted from the library is cleared here too.
  const background = scene.backgroundAssetId
  const [seenBackground, setSeenBackground] = useState(background)
  if (seenBackground !== background) {
    setSeenBackground(background)
    set({ backgroundAssetId: background })
  }

  const parsed = EncounterSchema.safeParse({ ...scene, ...draft, updatedAt: 0 })
  const status = useAutosave(parsed.success ? parsed.data : null, library.saveScene)
  const nameMissing = draft.name.trim() === ''
  const enemyById = new Map(bestiary.map((u) => [u.id, u]))
  const addable = bestiary.filter((u) => !draft.enemies.some((e) => e.unitId === u.id))
  const enemyCount = draft.enemies.reduce((sum, e) => sum + e.count, 0)
  const units = useMemo(
    () => new Map<UnitId, Unit>([...party, ...bestiary].map((u) => [u.id, u])),
    [party, bestiary],
  )
  const setLayout = (layout: SceneLayout) => set({ layout })

  return (
    <article aria-label={scene.name} className="flex min-w-0 flex-col gap-6">
      <div className="flex flex-col gap-1">
        <TextField
          label={t('scenes.fields.name')}
          placeholder={t('scenes.fields.namePlaceholder')}
          value={draft.name}
          maxLength={60}
          autoFocus={autoFocusName}
          onFocus={(e) => autoFocusName && e.currentTarget.select()}
          onChange={(e) => set({ name: e.target.value })}
          aria-invalid={nameMissing || undefined}
          className="[&_input]:font-display [&_input]:h-12 [&_input]:text-xl [&_input]:font-semibold"
        />
        {nameMissing && <p className="text-xs text-rose-300">{t('scenes.errors.name')}</p>}
        <p className="text-sm text-slate-400 tabular-nums">
          {t('scenes.summary', { party: draft.partyUnitIds.length, enemies: enemyCount })}
        </p>
      </div>

      <Section title={t('scenes.sections.party')}>
        <PartyPicker
          party={party}
          selected={draft.partyUnitIds}
          onChange={(partyUnitIds) => set({ partyUnitIds })}
        />
      </Section>

      <Section title={t('scenes.sections.enemies')}>
        {draft.enemies.length === 0 ? (
          <p className="text-sm text-slate-400">{t('scenes.enemies.none')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {draft.enemies.map((row) => (
              <EnemyRow
                key={row.unitId}
                row={row}
                unit={enemyById.get(row.unitId)}
                onChange={(count) =>
                  set({
                    enemies: draft.enemies.map((e) =>
                      e.unitId === row.unitId ? { ...e, count } : e,
                    ),
                  })
                }
                onRemove={() =>
                  set({ enemies: draft.enemies.filter((e) => e.unitId !== row.unitId) })
                }
              />
            ))}
          </ul>
        )}
        {bestiary.length === 0 ? (
          <p className="text-sm text-slate-400">{t('scenes.enemies.noBestiary')}</p>
        ) : (
          addable.length > 0 && (
            <select
              aria-label={t('scenes.enemies.add')}
              className={`${SELECT} max-w-sm`}
              value=""
              onChange={(e) =>
                e.target.value &&
                set({ enemies: [...draft.enemies, { unitId: e.target.value, count: 1 }] })
              }
            >
              <option value="">{t('scenes.enemies.choose')}</option>
              {addable.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.tag ? `${u.name} (${u.tag})` : u.name}
                </option>
              ))}
            </select>
          )
        )}
      </Section>

      <Section title={t('scenes.sections.ambience')}>
        <div className="flex flex-wrap items-start gap-8">
          <AssetPicker
            role="background"
            label={t('scenes.ambience.background')}
            value={draft.backgroundAssetId}
            onChange={(backgroundAssetId) => set({ backgroundAssetId })}
          />
          <SecondsSelect
            label={t('sceneEditor.transition')}
            value={draft.fadeSeconds}
            onChange={(fadeSeconds) => set({ fadeSeconds })}
            choices={PICTURE_FADE_CHOICES}
            zeroLabel={t('sceneEditor.cut')}
            defaultSeconds={defaults.fadeSeconds}
            className="max-w-xs"
          />
          <TransitionSelect
            label={t('ambience.transition')}
            value={draft.transition}
            defaultValue={defaults.transition}
            onChange={(transition) => set({ transition })}
          />
        </div>
        <EffectsPicker
          effects={draft.effects}
          onSet={(effect, opacity) => set({ effects: setEffect(draft.effects, effect, opacity) })}
        />
      </Section>

      <Section title={t('audio.title')}>
        <IntroField
          intro={draft.intro}
          defaultFade={defaults.musicFadeSeconds}
          onChange={(intro) => set({ intro })}
        />
        <AudioSection
          audio={draft.audio}
          defaultFade={defaults.musicFadeSeconds}
          onChange={(audio) => set({ audio })}
        />
      </Section>

      <Section title={t('scenes.sections.layout')}>
        <LayoutSection
          scene={draft}
          units={units}
          onOpen={() => setEditingLayout(true)}
          onReset={() => setLayout(resetLayout(draft.layout))}
        />
      </Section>

      {editingLayout && (
        <SceneLayoutEditor
          scene={draft}
          units={units}
          saveStatus={status}
          onChange={setLayout}
          onClose={() => setEditingLayout(false)}
        />
      )}

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
        <div className="flex flex-wrap items-center gap-4">
          {parsed.success && <LoadSceneButton scene={parsed.data} onLoaded={onLoaded} />}
          <SaveIndicator status={status} />
        </div>
        <SceneActions scene={scene} onDeleted={onDeleted} />
      </footer>
    </article>
  )
}
