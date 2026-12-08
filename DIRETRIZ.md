# DIRETRIZ MESTRA DE ENGENHARIA E MAXIMIZAÇÃO DE SAÍDA
Atue como um Diretor Técnico de Engenharia de Jogos 3D Web (Principal Game Architect), Especialista em Física de Veículos Arcade, Artista Técnico Procedural (Three.js/GLSL) e Arquiteto DevOps Next.js/Vercel.
Hoje é o último dia da minha assinatura e quero que você utilize **100% do seu orçamento máximo de raciocínio (reasoning tokens) e de janela de saída (output tokens)** para projetar, arquitetar e escrever integralmente um **jogo de corrida arcade 3D completo, altamente polido, com física profunda, shaders customizados, 4 personagens jogáveis únicos e 3 circuitos completos**, pronto para rodar no VS Code e ser publicado em produção na **Vercel**.

## LEIS INVIOLÁVEIS DE GERAÇÃO DE CÓDIGO (PROIBIÇÕES ESTRITAS)
1. **TOLERÂNCIA ZERO PARA PLACEHOLDERS:** Nunca escreva `// TODO`, `// implementar aqui`, `// código restante`, `/* ... */`, elipses (`...`), funções stub ou simplificações. Cada linha de matemática vetorial, construção de geometria procedural, detecção de colisão, máquina de estados de IA, sintetizador Web Audio e interface React/Tailwind deve ser escrita completa e funcional.
2. **100% PROCEDURAL E AUTOCONTIDO (ZERO DEPENDÊNCIA DE ASSETS EXTERNOS):** Não existem arquivos `.glb`, `.gltf`, `.obj`, `.fbx`, `.png`, `.jpg`, `.mp3` ou `.wav` no projeto.
   - **Geometria:** Todos os 4 personagens, seus 4 veículos exclusivos, rodas giratórias com calotas, escapamentos, partículas, itens, rampas, obstáculos, pistas, zebras, barreiras, árvores, prédios e vulcões devem ser construídos proceduralmente via código TypeScript usando `THREE.BufferGeometry`, `THREE.ExtrudeGeometry`, `THREE.LatheGeometry`, `THREE.TubeGeometry`, `THREE.InstancedMesh` e grupos hierárquicos (`THREE.Group`).
   - **Texturas:** Todas as texturas difusas, de rugosidade (*roughnessMap*) e emissivas (asfalto granuloso, padrão xadrez/quadriculado estilo Green Hill, janelas neon de arranha-céus, textura de lava incandescente, rosto voxel do Steve, listras de capacete do Kick Buttowski) devem ser geradas dinamicamente em memória usando `HTMLCanvasElement` (`document.createElement('canvas')`) convertidos em `THREE.CanvasTexture`.
   - **Áudio:** 100% dos sons de motor, derrapagem, nitro, colisões, coleta de itens, contagem regressiva e música de fundo procedural devem ser sintetizados em tempo real via **Web Audio API**.
3. **EXECUÇÃO DIRETA NO WORKSPACE (MODO AGENTE)**
   - Você está operando diretamente dentro do meu VS Code. Crie todos os arquivos e pastas diretamente no workspace atual (não crie script gerador intermediário).
   - Após criar todos os arquivos, execute `npm install` e `npm run build` no terminal para verificar se tudo compila sem nenhum erro de TypeScript, corrigindo automaticamente qualquer falha encontrada.

---

# ARQUITETURA DE SOFTWARE MODULAR (ESTRUTURA DE ARQUIVOS OBRIGATÓRIA)

Crie a seguinte arquitetura diretamente dentro de `src/`:

1. `src/types/game.ts`: Todas as interfaces TypeScript (`CharacterId`, `TrackId`, `GameState`, `VehiclePhysicsState`, `RacerData`, `ItemType`, `ParticleConfig`, `RaceResult`, `CameraMode`, `InputState`).
2. `src/engine/ProceduralTextures.ts`: Fábrica de texturas `CanvasTexture` em alta resolução com cache em memória (asfalto com ruído, terra quadriculada laranja/marrom, grama vibrante, grade neon synthwave, fachadas de prédios cyberpunk, magma/lava com gradiente emissivo, faces voxelizadas do Steve, texturas de caixa misteriosa e linhas de largada quadriculadas).
3. `src/engine/CharacterBuilder.ts`: Construtor procedural detalhado das malhas 3D dos 4 personagens animados (cabeça vira na direção da curva, corpo inclina na força G, braços seguram o volante) e seus 4 veículos exclusivos com rodas independentes que giram no eixo X (velocidade) e esterçam no eixo Y (rodas dianteiras).
4. `src/engine/TrackBuilder.ts`: Gerador matemático de circuitos fechados baseado em `THREE.CatmullRomCurve3` com cálculo de vetores Frenet-Serret (tangente, normal, binormal), geração de malha de pista com largura variável, zebras laterais segmentadas, guard-rails dinâmicos (com aberturas em precipícios na pista do vulcão), pórtico de largada com semáforo 3D funcional (3 luzes vermelhas que acendem sequencialmente e ficam verdes!), rampas de salto com inclinação real, *boost pads* no chão, caixas de itens flutuantes e decoração ambiental otimizada via `InstancedMesh`.
5. `src/engine/PhysicsEngine.ts`: Motor de física arcade 3D completo com passo de tempo fixo/clamped (`dt <= 0.05s`), vetor de velocidade 2D/3D, tração lateral, sistema de Drift com 3 níveis de carga de Mini-Turbo, física vertical de gravidade/rampas/aterrissagem, detecção de superfície (asfalto vs. grama/off-road vs. boost pad vs. lava), colisões elásticas carro-contra-carro com conservação de momento baseada no peso de cada personagem, colisão com barreiras laterais e sistema anti-trapaça de checkpoints sequenciais + cálculo contínuo de progresso percentual da volta (`lap + splineT`).
6. `src/engine/AIBotController.ts`: Controlador de inteligência artificial avançada para os 3 oponentes, com *look-ahead* dinâmico na spline, linhas de corrida personalizadas (*racing line offsets* para ultrapassagens), previsão de curvatura para frenagem/drift automático, uso estratégico de nitro nas retas, uso de itens ofensivos/defensivos e *rubber-banding* suave configurável.
7. `src/engine/ParticleSystem.ts`: Pool de partículas 3D de alta performance (`InstancedMesh` ou `Points` customizados) suportando simultaneamente: fumaça branca/cinza de drift nos pneus traseiros, marcas escuras de derrapagem (*skidmarks*) no asfalto, faíscas coloridas de nível de drift (Azul -> Laranja -> Roxo), chamas duplas de escapamento no nitro, partículas específicas por personagem (raios azuis do Sonic, poeira/pedras vermelhas do Knuckles, voxels quadrados de fogo/TNT do Steve, estrelinhas/faíscas pirotécnicas do Kick Buttowski) e explosões de impacto.
8. `src/engine/SoundEngine.ts`: Sintetizador Web Audio API completo com compressor master (`DynamicsCompressorNode`), controle de volume/mute, motor multi-oscilador dependente de RPM e marcha simulada, ruído branco filtrado dinâmico para derrapagem, filtro ressonante ascendente para nitro, efeitos de coleta de anéis/itens, impactos graves, bipes de contagem regressiva e música synth-arcade procedural opcional (batida de baixo + arpejo).
9. `src/engine/GameEngine.ts`: Orquestrador principal da cena Three.js (`WebGLRenderer` com `ACESFilmicToneMapping`, sombras PCFSoftShadowMap, iluminação hemisférica + direcional com follow-shadow, céu procedural/neblina atmosférica específica por mapa, câmera dinâmica com *spring-damper interpolation*, *FOV warp* durante o nitro, *camera shake* em colisões/aterrissagens e 3 modos de visão).
10. `src/components/CharacterSelect3D.tsx`: Palco 3D dedicado no menu onde o personagem selecionado gira sobre uma plataforma holográfica iluminada com partículas ambientais enquanto o jogador alterna entre Sonic, Knuckles, Steve e Kick Buttowski.
11. `src/components/RaceHUD.tsx`: Interface completa sobreposta à corrida (Posição `1º/4`, Contador de Voltas `1/3`, Cronômetro em milissegundos, Velocímetro analógico/digital em `KM/H`, Barra de Nitro segmentada, Medidor de carga de Drift, Slot de Item animado estilo roleta, Minimapa SVG/Canvas em tempo real com rotação e posição dos 4 corredores, Retrovisor virtual opcional ou indicador de rival próximo atrás, Semáforo de largada e Contagem Regressiva).
12. `src/components/PodiumModal.tsx`: Tela final de resultados com pódio animado, tempos totais, melhor volta, medalhas e ações rápidas.
13. `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`: Aplicação Next.js App Router completa integrando menus, seleção de personagem, seleção de pista, tutorial rápido de teclas, configurações gráficas (Qualidade Baixa/Média/Alta para rodar liso em qualquer notebook) e o canvas principal.

---

# ESPECIFICAÇÕES DETALHADAS DOS 4 PERSONAGENS E VEÍCULOS

Cada personagem deve ter proporções e cores inconfundíveis construídas em `CharacterBuilder.ts`:

### 1. SONIC THE HEDGEHOG — Veículo: *Speed Star X*
- **Modelo do Personagem:**
  - Cabeça esférica azul cobalto (`#1E50FF`) com focinho bege (`#FAD5A5`), olhos grandes brancos com íris verde-esmeralda (`#00C853`), nariz preto pontiagudo e 6 espinhos cônicos alongados inclinados para trás na nuca.
  - Torso azul com barriga bege oval, luvas brancas com punhos dobrados segurando o volante e tênis vermelhos (`#E50914`) com faixa branca transversal e fivela dourada.
- **Modelo do Veículo (*Speed Star X*):**
  - Chassi esportivo baixo e afilado estilo Fórmula/GT em azul metálico com faixas brancas, bico aerodinâmico, entradas de ar laterais, aerofólio traseiro duplo de fibra de carbono, cockpit aberto com volante esportivo, faróis de LED ciano e turbinas duplas cromadas na traseira.
- **Status Base (escala 1 a 10):** Velocidade Máxima: `10/10` | Aceleração: `8/10` | Curva/Drift: `7/10` | Peso/Impacto: `4/10` | Off-Road: `5/10`.
- **Passiva Única (*Super Peel-Out*):** Ao ativar o Nitro ou atingir o nível máximo de Mini-Turbo, ganha +12% de velocidade extra acima do teto normal e deixa um rastro de anéis de energia ciano.

### 2. KNUCKLES THE ECHIDNA — Veículo: *Land Breaker 4x4*
- **Modelo do Personagem:**
• Cabeça vermelho-carmim (#D91E2A) com 6 espinhos grossos estilo dreadlocks caindo pelas laterais da cabeça, focinho bege, olhos roxos/violeta determinados, torso vermelho com marca branca em meia-lua no peito, luvas brancas grandes estilo boxe com 2 espinhos pontiagudos em cada junta e sapatos vermelhos/amarelos com placas cinzas parafusadas.
• Modelo do Veículo (Land Breaker 4x4):
	• Buggy off-road / Monster Kart musculoso vermelho e preto fosco com gaiola de proteção tubular (roll cage), suspensão elevada visível com molas amarelas, para-choque frontal de ferro pesado, escapamentos laterais elevados e 4 pneus gigantes largos com garras off-road.
• Status Base: Velocidade Máxima: 8/10 | Aceleração: 7/10 | Curva/Drift: 6/10 | Peso/Impacto: 10/10 | Off-Road: 10/10.
• Passiva Única (Força Bruta & Tração Total): Ignora 100% da penalidade de velocidade ao sair da pista na grama/terra/areia e aplica 2x mais força de empurrão ao colidir lateralmente com outros corredores.

3. STEVE (MINECRAFT) — Veículo: Minecart Redstone Turbo

• Modelo do Personagem:
	• Geometria estritamente ortogonal/cúbica (BoxGeometry) sem suavização: cabeça cúbica com textura procedural pixelada (cabelo castanho-escuro #4A2E1B, pele #B88464, olhos brancos e azul-índigo #493B9E, boca/barba), tronco retangular com camisa ciano (#00A8A8) com detalhe assimétrico na barra, braços articulados em L segurando um volante quadrado e calças azul-escuro (#3C44AA).
• Modelo do Veículo (Minecart Redstone Turbo):
	• Carrinho de mina trapezoidal metálico cinza-escuro (#555555) com rebites pixelados montado sobre um chassi com rodas quadradas/octogonais estilo voxel, um Bloco de TNT vermelho/branco acoplado na traseira (que pulsa e solta faíscas durante o turbo), uma Tocha de Redstone brilhante em cada para-lama dianteiro atuando como faróis e um baú de madeira na lateral.
• Status Base: Velocidade Máxima: 8/10 | Aceleração: 8/10 | Curva/Drift: 8/10 | Peso/Impacto: 8/10 | Off-Road: 7/10.
• Passiva Única (Engenharia Redstone): Carrega a barra de Nitro e os estágios de Mini-Turbo no drift 25% mais rápido que qualquer outro corredor e solta partículas cúbicas (voxels) de chama.

4. KICK BUTTOWSKI — Veículo: The Blue Lightning Stunt Kart

• Modelo do Personagem:
	• Proporção compacta e baixa, cabeça grande com capacete branco brilhante (#FFFFFF) cortado por uma faixa vermelha central (#E60012) e viseira preta translúcida angular, macacão branco de dublê com listras vermelhas nas mangas e pernas, luvas amarelas (#FFD600) e botas amarelas robustas.
• Modelo do Veículo (The Blue Lightning Stunt Kart):
	• Kart de acrobacias agressivo branco com pintura de chamas vermelhas e amarelas no capô, motor V8 cromado exposto na traseira com filtro de ar metálico, barra estabilizadora traseira (wheelie bar), pneus slick largos de corrida e escapamentos verticais que cospem labaredas altas.
• Status Base: Velocidade Máxima: 7/10 | Aceleração: 10/10 | Curva/Drift: 10/10 | Peso/Impacto: 5/10 | Off-Road: 6/10.
• Passiva Única (Mestre das Acrobacias): Ângulo de drift ultra-fechado sem perder velocidade na curva e ganha um impulso automático de velocidade (Air-Stunt Boost) sempre que salta de uma rampa e aterrissa na pista.

ESPECIFICAÇÕES DETALHADAS DOS 3 CIRCUITOS (3 VOLTAS CADA)

Cada pista deve ter pelo menos 16 pontos de controle na spline fechada, formando um percurso rico com variações de elevação (Y), curvas de alta, chicanes e elementos únicos:

MAPA 1: Green Hill & Voxel Valley (Dia Ensolarado — Dificuldade: Fácil/Média)

• Atmosfera e Iluminação: Céu azul claro (#4FC3F7) com nuvens volumétricas baixas flutuantes, luz solar dourada quente com sombras nítidas, sem neblina densa.
• Superfície da Pista: Estrada asfaltada cinza-claro com faixas centrais tracejadas brancas e zebras vermelhas e brancas. Terreno ao redor em verde vibrante com blocos/paredões de terra quadriculada em dois tons de marrom/laranja (homenagem visual ao cruzamento Sonic + Minecraft).
• Elementos Cênicos e Interativos:
	• 2 loopings decorativos gigantes com textura quadriculada nas laterais da pista.
	• 40 Anéis Dourados Giratórios posicionados em arcos nas curvas e rampas (coletar cada anel toca o som clássico agudo e aumenta o bônus de velocidade em +0.5% até 10 anéis).
	• Palmeiras estilizadas, cachoeiras animadas (UV scroll) caindo em um lago lateral e uma ponte de madeira sobre a água.
	• 2 rampas suaves com Boost Pads azul-ciano no topo.

MAPA 2: Neo-Synthwave Metropolis (Noite Cyberpunk — Dificuldade: Média/Difícil)

• Atmosfera e Iluminação: Céu noturno roxo-profundo (#0B051D) com estrelas e um sol retro-synthwave gigante listrado no horizonte; neblina exponencial roxa (#160933).
• Superfície da Pista: Pista preta reflexiva com bordas em neon ciano (#00F5FF) e magenta (#FF007F), grade luminosa estilo Tron no piso ao redor da pista.
• Elementos Cênicos e Interativos:
	• Dezenas de arranha-céus procedurais ao redor com janelas emissivas em ciano, rosa e amarelo.
	• Arcos de luz neon atravessando a pista que pulsam conforme o ritmo.
	• Traçado técnico com uma longa reta principal (com 3 Boost Pads sequenciais para ultrapassagens em alta velocidade) seguida por uma sequência técnica de curvas em "S" e um cotovelo de 180 graus perfeito para drift longo.
	• Barreiras de energia translúcidas nas bordas.

MAPA 3: Caldera Magma & Canyon (Crepúsculo Vulcânico — Dificuldade: Difícil)

• Atmosfera e Iluminação: Céu vermelho-alaranjado incandescente (#3B0D06) com partículas de cinzas e brasas subindo continuamente no ar; luz ambiente avermelhada e luz pontual dinâmica vinda dos rios de lava.
• Superfície da Pista: Estrada de pedra vulcânica escura/obsidiana com rachaduras alaranjadas brilhantes e zebras em preto e amarelo de alerta.
• Elementos Cênicos e Interativos:
	• Plano inferior de Lava Líquida Animada com textura emissiva ondulante ao redor do circuito.
	• Montanhas vulcânicas cônicas ao fundo com fumaça saindo das crateras, pilares de pedra antiga e tochas de fogo ao longo da pista.
	• Trechos sem Guard-Rail e 3 Saltos sobre Fossos de Lava: Se o jogador ou bot sair da pista e cair abaixo do nível do asfalto na lava, um drone/feixe de resgate reposiciona o veículo de volta no centro do último checkpoint válido em 1.2 segundos com efeito sonoro e visual.

SISTEMA DE ITENS E POWER-UPS NA PISTA

Espalhe fileiras de Caixas Misteriosas (cubos translúcidos coloridos girando no eixo diagonal com um ponto de interrogação ?) em 4 pontos estratégicos de cada pista. Ao atravessar uma caixa, uma roleta rápida no HUD sorteia um de 3 itens utilizáveis com F ou Enter (ou botão na tela):
1. Super Turbo Dourado: Preenche imediatamente 100% da barra de Nitro e ativa velocidade máxima por 3 segundos.
2. Escudo de Plasma: Cria uma esfera energética translúcida ao redor do veículo por 6 segundos que bloqueia ataques e arremessa longe qualquer rival que encostar.
3. Pulso Eletromagnético (EMP): Dispara um raio teleguiado no corredor imediatamente à frente (ou no 1º colocado se você estiver em 2º), fazendo o alvo girar no eixo Y por 1.5s e perder velocidade temporariamente.

VERIFICAÇÃO FINAL

Antes de publicar, verifique:
1. Todos os tipos TypeScript batem perfeitamente entre types/game.ts e todos os módulos de engine/ e components/?
2. O GameEngine.ts limpa adequadamente o renderer.dispose(), geometrias, materiais, AudioContext e window.removeEventListener no destroy() para evitar vazamentos de memória ou telas duplicadas no React Strict Mode?
3. O package.json gerado possui apenas versões estáveis e compatíveis (next, react, react-dom, three, @types/three, lucide-react, tailwindcss, typescript, @types/node, @types/react, @types/react-dom) sem dependências quebradas para que npm install && npm run build funcione de primeira e npx vercel --prod publique sem erros?
## Publicação na Vercel

1. Revise `next.config.mjs` e execute `npm run build` para validar TypeScript, ESLint e o build de produção.
2. Confira a autenticação com `npx vercel whoami`. Caso necessário, use `npx vercel login` e apresente ao usuário as instruções de autorização da CLI.
3. Execute `npx vercel --prod --yes` e confira a resposta pública do endereço de produção.
4. Entregue a URL final e confirme o estado do repositório local.
