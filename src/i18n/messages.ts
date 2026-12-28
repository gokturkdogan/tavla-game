import type { Locale } from './locale'

const tr = {
  title: 'Sedef · Tavla',
  description: 'Telefonda iki kişilik tavla.',
  heading: 'Sedef',
  tagline: 'İki kişilik tavla, telefonunda.',
  status: 'Masa hazırlanıyor. İlk oyun yakında burada.',
  language: 'Dil',
}

export type Messages = Record<keyof typeof tr, string>

const ru: Messages = {
  title: 'Sedef · Нарды',
  description: 'Нарды на двоих в телефоне.',
  heading: 'Sedef',
  tagline: 'Нарды на двоих — прямо в телефоне.',
  status: 'Готовим доску. Скоро здесь можно будет сыграть.',
  language: 'Язык',
}

export const messages: Record<Locale, Messages> = { tr, ru }

/** Dil adları her arayüz dilinde kendi yazımıyla gösterilir. */
export const localeNames: Record<Locale, string> = { tr: 'Türkçe', ru: 'Русский' }
