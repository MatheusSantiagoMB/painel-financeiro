/** Id igual para o mesmo texto: importar de novo não cria nada repetido. */
export async function idDaChave(chave: string): Promise<string> {
  const resumo = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(chave))
  const hex = Array.from(new Uint8Array(resumo), (b) => b.toString(16).padStart(2, '0'))
  return `imp_${hex.join('')}`
}

/** Arquivo de banco vem em UTF-8 ou, os mais antigos, em Windows-1252. */
export function decodificar(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}
