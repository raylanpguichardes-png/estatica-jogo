# Estática

Protótipo de luta 3D em arena aberta, com um modo em que os golpes seguem a música. Nome provisório, projeto pessoal.

## Pastas

- `src/`: código, modelos e músicas. É aqui que se edita.
- `dist/pc/`: versão pronta de PC (teclado e mouse).
- `dist/celular/`: versão pronta de celular (toque).

## Rodar no computador

    python3 -m http.server 8000 --directory dist/pc

Depois abra http://localhost:8000. Abrir o `index.html` direto não funciona.

## Gerar de novo depois de editar

    cd src
    python3 monta.py

## Vercel

O `vercel.json` publica `dist/pc`. Com o repositório importado no Vercel, cada envio atualiza o mesmo link.
