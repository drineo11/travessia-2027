# Travessia 2027 — aplicação web

Site estático (sem banco de dados, sem login) para acompanhar o lecionário **Travessia — Nossos passos na história da redenção** pelo celular ou computador.

## O que tem

- **Início**: logo, contagem para o início, card da semana atual, números (52 / 260 / 52), como funciona, linha do ano com os 52 domingos e os 7 blocos bíblicos.
- **Hoje**: abre direto o conteúdo do dia (domingo → mensagem; segunda a sexta → devocional; sábado → Descobertas em Casa).
- **Semanas**: lista das 52 semanas por mês, com busca e filtro por bloco.
- **Página da semana**: arte, mensagem de domingo **com o link da pregação**, fio da redenção, os 5 devocionais, Descobertas em Casa (com campos de anotação) e oração da semana.
- Marcação de “concluído” e anotações salvas **só no aparelho** da pessoa (localStorage).
- Funciona offline depois da primeira visita e pode ser “instalado” na tela inicial do celular.

## Estrutura

```
app/                 ← esta é a pasta que vai para a hospedagem
  index.html
  styles.css
  app.js
  data.js            ← conteúdo das 52 semanas (gerado automaticamente)
  mensagens.js       ← LINKS DAS MENSAGENS (editar aqui)
  assets/semanas/    ← artes de cada semana (ex.: 04-isaque.webp)
tools/
  build_data.py      ← regenera app/data.js a partir do PDF final e da planilha
  build_capas.py     ← prepara as artes da pasta CAPAS/
  serve.js           ← servidor local para testes
```

## Colocar o link de cada mensagem

Abra `app/mensagens.js` e preencha a linha da semana:

```js
4: { link: "https://youtu.be/XXXXXXXXXXX", pregador: "Pr. Fulano", imagem: "assets/semanas/04-isaque.webp", outros: [] },
```

- Link do YouTube aparece com o vídeo incorporado na página; qualquer outro link (Spotify, Drive…) vira um botão.
- Enquanto `link` estiver vazio, a página mostra “Link disponível após o culto…”.
- `outros` serve para links extras, ex.: mensagem especial de uma das comunidades:
  `outros: [{ titulo: "Mensagem na Aliança Jardins", link: "https://..." }]`

## Adicionar a arte de uma semana

Coloque a imagem original (16:9) na pasta `CAPAS/` com o nome `21 - JOSIAS.png` (número da semana, traço, personagem) e rode na pasta Travessia:

```powershell
python tools/build_capas.py
```

O script gera a versão leve e preenche o campo `imagem` no `mensagens.js`. Semanas sem imagem mostram uma capa tipográfica automática.

## Atualizar o conteúdo do devocional

Os textos vêm do PDF final (`Travessia_2027_Lecionario_A5.pdf`). Se ele for corrigido, substitua o arquivo mantendo o nome e rode na pasta Travessia:

```powershell
python tools/build_data.py
```

## Testar no computador

```powershell
node tools/serve.js
```

Abra http://localhost:5173. Para simular outra data: `http://localhost:5173/?hoje=2027-03-10`.

## Publicar

Publicado na Vercel (time **drineos-projects**, projeto **travessia-2027**): https://travessia-2027.vercel.app

O código fica em https://github.com/drineo11/travessia-2027, conectado à Vercel: **cada envio (push) para a branch `main` publica o site automaticamente** em 1–2 minutos.

Para publicar uma atualização (ex.: depois de colocar links em `mensagens.js`), na pasta Travessia:

```powershell
git add -A; git commit -m "Link da mensagem da semana 4"; git push
```

Também dá para editar `app/mensagens.js` direto no site do GitHub (ícone de lápis → *Commit changes*) — a Vercel publica do mesmo jeito.

Qualquer outra hospedagem de site estático serve (GitHub Pages, Netlify, Vercel, Cloudflare Pages ou a hospedagem da igreja): basta enviar o conteúdo da pasta `app/`. Depois de publicar alterações, aumente a versão em `app/sw.js` (`travessia-v1` → `travessia-v2`) para os celulares buscarem a versão nova.
