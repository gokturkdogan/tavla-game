import type { MetadataRoute } from 'next'
import { brand } from '@/brand'

const icon = (name: string, size: number, purpose: 'any' | 'maskable') =>
  ({ src: `/icons/${name}-${size}.png`, sizes: `${size}x${size}`, type: 'image/png', purpose }) as const

/**
 * Tek ve değişmez bildirim. `id` uygulamanın kimliğidir, değişirse telefon onu başka uygulama sayar.
 * Yön yazılmaz: ekran telefonun kendi döndürme kilidine uyar, iki yönde de oynanır.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: brand.name,
    short_name: brand.name,
    description: 'Tavla · Короткие нарды',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    theme_color: brand.colors.petrol,
    background_color: brand.colors.petrol,
    categories: ['games'],
    icons: [icon('icon', 192, 'any'), icon('icon', 512, 'any'), icon('maskable', 192, 'maskable'), icon('maskable', 512, 'maskable')],
  }
}
