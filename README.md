# Residencial Mirante do Parque — visualização 3D

Projeto demonstrativo (empreendimento fictício) em **Vite + TypeScript + Three.js**, sem framework de UI.

```bash
npm install
npm run dev        # desenvolvimento
npm run build      # checagem de tipos + build estático em dist/
npm run preview    # serve o build
npm run gerar-dados  # regenera src/data/unidades.json (semente fixa)
```

Deploy na Cloudflare Pages: comando de build `npm run build`, diretório de saída `dist`.

## Estrutura

```
src/
  main.ts            liga cena, interface e estado
  state.ts           estado central (store com subscribe)
  data/              tipos, unidades.json (60 unidades) e consultas/filtros
  scene/             renderer, prédio, terreno, entorno, árvores, sol, câmera, picking
  ui/                esqueleto, filtros, lista de andares, painel, sol, barra da vista, planta
  styles/main.css    layout responsivo (painel lateral → gaveta abaixo de 760 px)
scripts/gerar-unidades.mjs
```

## Convenções

- Eixos: +X = leste, −Z = norte, +Y = cima (metros reais).
- Térreo com pilotis de 4,5 m; pé-direito de 3,0 m; piso do 15º andar a 46,5 m.
- Finais 01 (NE) e 04 (NO): tipo B, 3 quartos, 94,5 m². Finais 02 (SE) e 03 (SO): tipo A, 2 quartos, 68,3 m².
- Finais 01/02 têm a fachada principal a leste (nascente); 03/04 a oeste (poente).

## Publicação (GitHub Pages)

O fluxo `.github/workflows/deploy.yml` compila e publica o site a cada envio para `main`.
Configuração única no GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
Endereço: https://oasiscompany538-ctrl.github.io/imovel3d-teste/
