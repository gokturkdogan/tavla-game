import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

const serverOnly = {
  group: ['@/server', '@/server/*', '**/server/*'],
  message: 'Sunucu modülü istemci paketine giremez.',
}
const notInEngine = {
  group: ['react', 'react-dom', 'next', 'next/*', 'three', 'three/*', '@/ui/*', '@/scene/*', '@/audio/*', '@/app/*'],
  message: 'Kural motoru saf TypeScript kalır.',
}

export default defineConfig([
  globalIgnores(['.next/**', '.artifacts/**', 'out/**', 'build/**', 'next-env.d.ts']),
  ...nextVitals,
  ...nextTs,
  {
    files: ['src/{ui,i18n,scene,audio}/**'],
    rules: { 'no-restricted-imports': ['error', { patterns: [serverOnly] }] },
  },
  {
    files: ['src/game/**'],
    rules: { 'no-restricted-imports': ['error', { patterns: [serverOnly, notInEngine] }] },
  },
])
