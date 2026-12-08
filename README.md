# Gridrush

Corrida arcade 3D em que Sonic, Knuckles, Steve e Kick Buttowski disputam três voltas em karts com habilidades próprias. Segure o drift para carregar o mini-turbo, use o nitro nas retas e pegue caixas de itens pelo caminho.

**[Jogar no navegador](https://astra-cyan-five.vercel.app)**

![Sonic e o Speed Star X na garagem do Gridrush](docs/garagem.webp)

## Circuitos

| Circuito | O que esperar |
| --- | --- |
| Green Hill & Voxel Valley | Anéis, rampas de impulso e uma ponte sobre a água. |
| Neo-Synthwave Metropolis | Retas com nitro, curvas em S e barreiras neon. |
| Caldera Magma & Canyon | Saltos sobre lava e trechos sem proteção lateral. |

![Corrida em Green Hill com o velocímetro e minimapa](docs/corrida.webp)

## Como jogar

Use **WASD** ou as **setas** para acelerar, frear e virar. Segure **Espaço** na curva para derrapar e solte para ganhar impulso. **Shift** ativa o nitro, **F** ou **Enter** usa um item, **C** troca a câmera e **Esc** pausa. No celular, os controles aparecem na tela.

## Rodar localmente

Com Node.js 22, execute:

```sh
npm ci
npm run dev
```

Abra [localhost:3000](http://localhost:3000). Para verificar ESLint e TypeScript e gerar a versão de produção, execute `npm run build`.

O jogo usa Next.js, TypeScript, Three.js e Web Audio. Os modelos, pistas, texturas e sons são gerados pelo próprio jogo. As imagens desta página são capturas de tela.
