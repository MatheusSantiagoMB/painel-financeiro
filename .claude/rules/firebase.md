---
paths:
  - "firestore.rules"
  - "firestore.indexes.json"
  - "firebase.json"
  - "tests/regras/**"
  - "src/lib/firebase.ts"
  - "src/funcionalidades/**/api.ts"
  - "src/funcionalidades/**/esquema.ts"
---

# Firebase

- Esquema Zod, `firestore.rules` e teste de regra mudam juntos.
- Toda regra de escrita usa `ehDono(uid)`, `hasOnly`, `hasAll` e confere tipo e limite de cada campo. Nunca `if true` nem `if request.auth != null` sozinho.
- Para cada coleção, teste: dono pode; outro usuário não; sem login não; campo extra não; valor fora do limite não.
- Rode `npm run test:regras` antes de `npm run publicar:regras`.
- Ao adicionar campo a uma coleção que já tem dados: os documentos antigos não têm o campo, e as regras vão recusar a edição deles. Aceite o formato antigo ou migre antes.
- Desenvolvimento e testes usam emuladores. Nunca grave dados de teste no projeto real.
- Consulta nova pode precisar de índice em produção, mesmo funcionando no emulador.
- Apagar documento não apaga subcoleções.
