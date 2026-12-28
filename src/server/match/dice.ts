import 'server-only'
import { randomInt } from 'node:crypto'
import type { Die } from '@/game'

/** Oyundaki tek rastgelelik kaynağı. Testler zarı yalnız bu modülü değiştirerek denetler. */
export const rollDie = (): Die => randomInt(1, 7) as Die
