---
name: publicar
description: Publica o app no GitHub Pages e as regras no Firebase, e confere o resultado no site. Use quando o usuário pedir para publicar ou ao fechar uma fase.
---

# Publicar

1. `git status` limpo e `npm run verificar` passando.
2. Confira que `git log origin/main..HEAD` não leva credencial, extrato ou dado real.
3. **Se as regras ou os índices mudaram:** os testes de regras passaram? Então confirme o projeto com `npx firebase use` e rode `npm run publicar:regras` antes do push.
   - Mudança que o site atual não aguenta (campo novo obrigatório): primeiro publique regras que aceitam os dois formatos, depois o site, depois aperte as regras.
4. `git push` e `gh run watch --exit-status`. Se falhar, `gh run view --log-failed`, corrija e repita.
5. Abra o site publicado, confira a mudança e o console.

Para voltar atrás: `git revert` do commit e push. Nunca force push.
