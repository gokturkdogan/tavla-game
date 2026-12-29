import { avatarIds } from '@/avatars'
import { brand } from '@/brand'
import { avatarNames } from '@/i18n/avatar-names'
import { getRequestLocale } from '@/server/request-locale'
import { Avatar } from '@/ui/avatar'
import { Emblem } from '@/ui/emblem'
import { Picture } from '@/ui/picture'
import styles from './page.module.css'

/** Yalnız geliştirmede açılan marka kareleri. `pnpm shots --yol /onizleme/marka` ile çekilir. */
export default async function BrandPreview() {
  const names = avatarNames[await getRequestLocale()]
  return (
    <main className={styles.sheet}>
      <section className={styles.row} aria-label="Amblem">
        <Emblem size={160} />
        <Emblem size={40} />
        <h1>{brand.name}</h1>
        <div className={styles.light}>
          <Emblem size={160} tone="acik" />
          <Emblem size={40} tone="acik" />
          <Picture src="/brand/marka-yazisi-acik.svg" alt="" width={180} height={90} />
        </div>
      </section>
      <section className={styles.row} aria-label="Simgeler">
        {[16, 32, 48].map(size => <Picture key={size} src="/icon.svg" alt="" width={size} height={size} />)}
        <Picture src="/icons/icon-192.png" alt="" width={96} height={96} />
        <Picture src="/apple-icon.png" alt="" width={96} height={96} />
        <Picture className={styles.mask} src="/icons/maskable-192.png" alt="" width={96} height={96} />
      </section>
      <section className={styles.row} aria-label="40 px avatarlar">
        {avatarIds.map(id => <Avatar key={id} id={id} name="" />)}
      </section>
      <section className={styles.grid} aria-label="Avatarlar">
        {avatarIds.map(id => (
          <figure key={id} className={styles.card}>
            <Avatar id={id} name="" size={132} />
            <figcaption>{names[id]}</figcaption>
          </figure>
        ))}
      </section>
    </main>
  )
}
