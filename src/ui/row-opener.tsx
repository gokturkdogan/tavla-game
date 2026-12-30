import { mac } from '@/i18n/messages/mac'
import { useText } from './locale-provider'
import styles from './row-opener.module.css'

/** Oyuncu satırının tamamını kaplayan saydam düğme, profil kutusunu açar. Satır `position: relative` olmalıdır. Satırdaki `RowButton`lar ondan sonra gelir ve üstünde kalır. */
export function RowOpener({ name, onOpen }: { name: string; onOpen: () => void }) {
  const t = useText(mac)
  return <button type="button" className={styles.open} aria-haspopup="dialog" aria-label={t('profilAc', { ad: name })} onClick={onOpen} />
}
