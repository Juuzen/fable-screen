import { useId, type ReactNode } from 'react'

import { StorageEstimate } from './StorageEstimate'

/** Frame shared by the Audio and Video library sections. */
export function LibraryPage({
  title,
  intro,
  children,
}: {
  title: string
  intro: string
  children: ReactNode
}) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="mx-auto flex w-full max-w-5xl flex-col gap-6 pb-12">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id={id} className="font-heading text-3xl font-bold tracking-wide text-ink-strong">
            {title}
          </h2>
          <p className="text-sm text-muted">{intro}</p>
        </div>
        <StorageEstimate />
      </header>
      {children}
    </section>
  )
}

/** A titled block that is not a shelf (e.g. custom effects, sound slots). */
export function LibraryBlock({
  title,
  hint,
  children,
}: {
  title: string
  hint?: string
  children: ReactNode
}) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="panel flex flex-col gap-4 bg-panel/40 p-5">
      <div className="flex flex-col gap-1">
        <h3 id={id} className="font-heading text-lg font-semibold tracking-wide text-ink">
          {title}
        </h3>
        {hint && <p className="max-w-prose text-sm text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  )
}
