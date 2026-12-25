// Depois de cada edição, formata o arquivo com o Biome. Nunca bloqueia o trabalho.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const raiz = process.env.CLAUDE_PROJECT_DIR ?? process.cwd()
const biome = join(raiz, 'node_modules', '@biomejs', 'biome', 'bin', 'biome')
try {
  const arquivo = JSON.parse(readFileSync(0, 'utf8')).tool_input?.file_path
  if (arquivo && /\.(tsx?|jsx?|mjs|css|json)$/.test(arquivo) && existsSync(biome)) {
    spawnSync(process.execPath, [biome, 'check', '--write', '--no-errors-on-unmatched', arquivo], {
      cwd: raiz,
      stdio: 'ignore',
      timeout: 20_000,
    })
  }
} catch {
  // Entrada inesperada: ignora. O "npm run verificar" pega o que faltar.
}
