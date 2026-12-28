import 'server-only'
import { randomInt } from 'node:crypto'
import type { Color } from '@/game'
import { codeAlphabet, codeLength } from '@/room-code'

export const randomCode = (): string => Array.from({ length: codeLength }, () => codeAlphabet[randomInt(codeAlphabet.length)]).join('')

/** Renkler kura ile dağılır, önce gelen hep aynı rengi almaz. */
export const randomSeats = (first: string, second: string): Record<Color, string> =>
  randomInt(2) === 0 ? { A: first, B: second } : { A: second, B: first }
