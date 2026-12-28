import { createTabStore } from './tab-store'

/** Oturum, ekran açıkken kapandı. Giriş ekranı nedenini söyler. */
export const sessionLost = createTabStore('sedef-oturum-bitti')

/** Giriş bu sekmede yeni bitti. Süren maçı olan oyuncu lobide durmadan masasına geçer. */
export const justSignedIn = createTabStore('sedef-giris-bitti')
