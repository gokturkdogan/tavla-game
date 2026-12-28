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
    files: ['src/{ui,i18n,scene,audio,live}/**'],
    rules: { 'no-restricted-imports': ['error', { patterns: [serverOnly] }] },
  },
  {
    // Three.js yalnız masa açılınca import() ile iner. Tip içe aktarımı serbesttir.
    files: ['src/{ui,app}/**'],
    rules: {
      '@typescript-eslint/no-restricted-imports': ['error', { patterns: [{
        group: ['three', 'three/*', '@/scene/*'], allowTypeImports: true, message: 'Sahneyi import() ile tembel yükle.',
      }] }],
    },
  },
  {
    files: ['src/{game,play}/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [serverOnly, notInEngine] }],
      'no-restricted-globals': ['error', 'Date', 'performance', 'crypto', 'process', 'window', 'document', 'fetch', 'setTimeout'],
      'no-restricted-properties': ['error', { object: 'Math', property: 'random', message: 'Zar motora dışarıdan gelir.' }],
    },
  },
])
