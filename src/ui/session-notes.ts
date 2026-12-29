import { clearTabStores, createTabStore } from './tab-store'

/** Oturum, ekran açıkken kapandı. Giriş ekranı nedenini söyler. */
export const sessionLost = createTabStore('sedef-oturum-bitti')

/** Giriş bu sekmede yeni bitti. Süren maçı olan oyuncu lobide durmadan masasına geçer. */
export const justSignedIn = createTabStore('sedef-giris-bitti')

/** Oturum ekran açıkken bitti. Oyuncunun yarım kalan işi silinir. Davet kodu kişiye ait değildir, girişten sonrası için durur. */
export function endSession(): void {
  clearTabStores(['sedef-davet'])
  sessionLost.write('1')
}
