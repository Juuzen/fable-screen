import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

export function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas text-ink">
      <p className="text-xl">{t('notFound')}</p>
      <Link to="/master" className="text-focus underline">
        {t('master.title')}
      </Link>
    </main>
  )
}
