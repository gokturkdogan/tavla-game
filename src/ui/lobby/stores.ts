import { createTabStore } from '../tab-store'

/** Bağlantıyla gelen davet kodu. Giriş ve profil boyunca bu sekmede bekler. */
export const inviteCode = createTabStore('sedef-davet')

const roomCode = createTabStore('sedef-oda')
export const keepRoomCode = (roomId: string, code: string): void => roomCode.write(`${roomId} ${code}`)

/** Kendi odasının kodu. Sunucu kodu saklamadığı için yalnız odayı açan sekme bilir. Başka odanın kodu gösterilmez. */
export function useRoomCode(roomId: string): string | null {
  const [id, code] = roomCode.useValue()?.split(' ') ?? []
  return id === roomId && code ? code : null
}
