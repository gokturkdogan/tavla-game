import type { Locale } from '@/i18n/locale'

/** Dil düğmesinin zemini. Kutuyu doldurur, taşan kenarı kırpılır. */
export function Flag({ locale, className }: { locale: Locale; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 90 60" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {locale === 'tr' ? (
        <>
          <path fill="#e30a17" d="M0 0h90v60H0z" />
          <path fill="#fff" d="m41.75 30 13.568-4.408-8.386 11.541V22.867l8.386 11.541zm.925 8.021a15 15 0 1 1 0-16.042 12 12 0 1 0 0 16.042z" />
        </>
      ) : (
        <>
          <path fill="#fff" d="M0 0h90v20H0z" />
          <path fill="#0039a6" d="M0 20h90v20H0z" />
          <path fill="#d52b1e" d="M0 40h90v20H0z" />
        </>
      )}
    </svg>
  )
}
