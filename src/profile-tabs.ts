/** Profilim bölümleri, sekme sırasıyla. `/profil?bolum=` aynı adları kullanır, bu yüzden liste sunucuda da okunur. */
export const profileTabs = ['dukkan', 'arkadaslar', 'siralama', 'maclar'] as const
export type ProfileTab = (typeof profileTabs)[number]

export const isProfileTab = (value: unknown): value is ProfileTab => profileTabs.some(id => id === value)
