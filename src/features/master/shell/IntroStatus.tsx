import { Hourglass } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useShowStore } from '@/app/store'
import { introEndsAt } from '@/domain'

/** How long before the fighters come in, counting down. */
export function IntroStatus() {
  const { t } = useTranslation()
  const endsAt = useShowStore((s) => introEndsAt(s.show.audio.intro))
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.ceil((endsAt - now) / 1000))
  return (
    <span
      role="status"
      title={t('master.battle.introHint')}
      className="flex items-center gap-1.5 text-sm text-warning-note tabular-nums"
    >
      <Hourglass className="h-4 w-4" aria-hidden="true" />
      {/* The number changes too often to be read aloud each time. */}
      {t('master.battle.intro')} <span aria-hidden="true">{seconds} s</span>
    </span>
  )
}
