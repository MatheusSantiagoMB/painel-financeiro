import { execFileSync } from 'node:child_process'

export default function preparar() {
  execFileSync(process.execPath, ['scripts/criar-usuario-local.mjs'], { stdio: 'inherit' })
}
