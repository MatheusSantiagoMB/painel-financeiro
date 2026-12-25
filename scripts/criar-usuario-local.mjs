// Cria no emulador de Auth o usuário "dono-local", que as regras do Firestore liberam.
// Uso: com os emuladores ligados, rode "npm run usuario:local".
const projeto = 'demo-financeiro'
const url = `http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${projeto}/accounts`

const resposta = await fetch(url, {
  method: 'POST',
  // "Bearer owner" é a credencial fixa de administrador do emulador. Não existe em produção.
  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
  body: JSON.stringify({
    localId: 'dono-local',
    email: 'dono@local.test',
    password: 'senha-local',
    displayName: 'Dono Local',
  }),
})
const corpo = await resposta.json()
const jaExiste = /DUPLICATE_LOCAL_ID|EMAIL_EXISTS/.test(corpo.error?.message ?? '')
if (!resposta.ok && !jaExiste) {
  console.error('Não consegui criar o usuário local:', corpo.error?.message ?? resposta.status)
  process.exit(1)
}
console.log('Usuário local pronto: dono@local.test / senha-local')
