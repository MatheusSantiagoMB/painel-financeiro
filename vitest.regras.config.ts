import { defineConfig } from 'vitest/config'

// Testes das regras do Firestore. Rodam dentro do emulador: npm run test:regras
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/regras/**/*.test.ts'],
    fileParallelism: false,
  },
})
