import { brand } from '@/brand'
import type { Locale } from './locale'

const tr = {
  title: `${brand.name} · Tavla`,
  description: 'Telefonda iki kişilik tavla.',
  tagline: 'İki kişilik tavla, telefonunda.',
  status: 'Masa hazırlanıyor. İlk oyun yakında burada.',
  language: 'Dil',
}

export type Messages = Record<keyof typeof tr, string>

const ru: Messages = {
  title: `${brand.name} · Короткие нарды`,
  description: 'Короткие нарды на двоих в телефоне.',
  tagline: 'Короткие нарды на двоих — прямо в телефоне.',
  status: 'Готовим доску. Скоро здесь можно будет сыграть.',
  language: 'Язык',
}

export const messages: Record<Locale, Messages> = { tr, ru }

/** Dil adları her arayüz dilinde kendi yazımıyla gösterilir. */
export const localeNames: Record<Locale, string> = { tr: 'Türkçe', ru: 'Русский' }
