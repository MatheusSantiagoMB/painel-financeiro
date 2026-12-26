// Cria os usuários de teste no emulador de Auth. "dono-local" é o que as regras liberam; os
// outros só entram depois de convidados.
// Uso: com os emuladores ligados, rode "npm run usuario:local".
const projeto = 'demo-financeiro'
const url = `http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${projeto}/accounts`

async function pedir(caminho, dados) {
  const resposta = await fetch(`${url}${caminho}`, {
    method: 'POST',
    // "Bearer owner" é a credencial fixa de administrador do emulador. Não existe em produção.
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify(dados),
  })
  return { ok: resposta.ok, corpo: await resposta.json() }
}

for (const [localId, displayName] of [
  ['dono-local', 'Dono Local'],
  ['mae-local', 'Mãe Local'],
  ['irma-local', 'Irmã Local'],
  ['vizinha-local', 'Vizinha Local'],
  ['filho-local', 'Filho Local'],
]) {
  const email = `${localId.replace('-local', '')}@local.test`
  const dados = { localId, email, password: 'senha-local', displayName, emailVerified: true }
  let { ok, corpo } = await pedir('', dados)
  if (/DUPLICATE_LOCAL_ID|EMAIL_EXISTS/.test(corpo.error?.message ?? '')) {
    ;({ ok, corpo } = await pedir(':update', dados))
  }
  if (!ok) {
    console.error('Não consegui criar o usuário local:', corpo.error?.message)
    process.exit(1)
  }
  console.log(`Usuário local pronto: ${email} / senha-local`)
}
