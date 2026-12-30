# Power Rangers: Forever Morphin (MVP)

Beat 'em up 2.5D cooperativo, para até 6 jogadores locais. Foi feito em JavaScript puro, sem engine. As músicas são os MP3 de `art/Soundtracks` e os efeitos sonoros são gravações CC0 montadas por `tools/make_sfx.py` (`art/sfx`, com sons gerados por código de reserva); os rangers vêm de `art/rangers.js`, os inimigos de `art/enemies.js` e o cenário pintado de `art/pack.js`.

> **⚠️ Aviso: projeto de fã, sem fins lucrativos**
>
> Este é um projeto de fã, feito apenas para estudar e testar tecnologias (JavaScript, three.js, shaders, áudio e controles no navegador). Ele **não tem fins lucrativos**: não é vendido, não tem anúncios e não aceita doações.
>
> *Power Rangers*, *Teenage Mutant Ninja Turtles* e os personagens, nomes, imagens e músicas ligados a essas marcas pertencem aos seus respectivos donos (Hasbro, Paramount/Nickelodeon e demais detentores de direitos). Este projeto não tem vínculo com eles, nem é aprovado ou patrocinado por eles.
>
> Se algum detentor de direitos fizer um pedido formal, o conteúdo indicado será removido, ou o projeto inteiro, ou este README será ajustado, conforme o pedido. Para isso, basta entrar em contato com o dono deste repositório.

Os gráficos usam **three.js** no estilo "HD-2D":
- **Cenário 3D de verdade:** prédios com fachadas em pixel art, toldos, postes, containers, armazém e fontes.
- **Desempenho automático:** se a luta ficar lenta, o jogo diminui sozinho a resolução do cenário 3D e troca o filtro CRT animado pelo parado (guarda o nível por 3 dias; `?level=0` a `?level=3` fixa um nível). Os shaders e as texturas da fase 1 são preparados durante os menus.
- **Personagens:** continuam em pixel art, como sprites que recebem luz e projetam sombra.
- **Iluminação:** luzes dinâmicas dos letreiros neon, dos postes, dos golpes e explosões.
- **Poças** que refletem as luzes.
- **Céu e mar:** pôr do sol retrô em shader e mar animado.
- **Pós-processamento:** bloom neon, desfoque tilt-shift no fundo e vinheta.

Se o navegador não tiver WebGL, o jogo volta sozinho para o renderizador 2D original.

## Como rodar
- Basta abrir o `index.html` no Chrome ou no Edge.
- Outra opção é o `start.bat` (precisa do Node). Ele sobe um servidor local em http://localhost:8080, que é a opção recomendada para usar controles. Por ele, os sprites alterados são empacotados sozinhos ao abrir a página ou apertar F5 (precisa do Python).

## Android (joga sem internet)
- **Instalar:** baixe o `forever-morphin.apk` na página de [Releases](https://github.com/rainzrz/power-rangers-forever-morphin/releases/latest), abra o arquivo no celular e permita a instalação de apps dessa fonte. Precisa do Android 8 ou mais novo e de uns 700 MB livres. O jogo inteiro vai dentro do APK; a permissão de rede é só para jogar com outros aparelhos do mesmo Wi-Fi.
- **Atualizações:** ao abrir com internet, o app procura uma versão nova no site, baixa só os arquivos que mudaram e avisa no menu (toque no aviso, ou ela entra na próxima vez que abrir). Nos dados móveis, só baixa atualizações de até 20 MB. APK novo, só quando muda algo em `tools/android`. (A 1.1 e as anteriores não se atualizam sozinhas.)
- **Publicar uma versão:** `git add` nos arquivos, `python tools/make_update.py` (refaz a lista `atualizacao.txt`), commit e push para o `main`. Sem refazer a lista, os celulares ficam na versão antiga.
- **Gerar de novo:** `python tools/build_apk.py --version 1.1` (precisa do JDK e do Android SDK; não usa Gradle). O APK sai em `build/`. A chave de assinatura fica em `~/.android/forever-morphin.jks`, com a senha ao lado, e não vai para o git: sem ela, uma versão nova não instala por cima da antiga.
- **Desempenho:** se a partida ficar lenta no celular, o jogo diminui sozinho a resolução e depois troca o filtro CRT pelo mais leve.

## Jogar em rede (LAN)
Até 6 aparelhos no mesmo Wi-Fi, cada um na sua tela: celular com celular, PC com celular ou PC com PC. Vale para História e Versus, e não precisa de internet (o roteador de um celular também serve).

1. **Abra o jogo:** no celular, pelo app; no PC, pelo `start.bat` (abrir o `index.html` direto ou o site não serve para a rede). Na primeira vez o Windows pergunta sobre o firewall: permita o Node em redes privadas.
2. **Um cria a sala:** `JOGAR EM REDE` > `CRIAR SALA`, e escolhe o modo e se há bots.
3. **Os outros entram:** `JOGAR EM REDE` > `ENTRAR EM UMA SALA`. As salas aparecem sozinhas; se não aparecer, use `DIGITAR ENDERECO`.
4. Quem criou escolhe `COMECAR`. Cada um pega um ranger, como no jogo local.

- **Sem o app** (outro PC, iPhone): abra no navegador o endereço que aparece na sala.
- Todos precisam da **mesma versão** do jogo. A sala avisa quando são diferentes.
- Quem sai ou perde a conexão vira bot e a partida continua. Se quem criou a sala sair, ela fecha.
- Só dá para entrar antes de a partida começar. O progresso em rede não vai para os saves.

Como funciona: cada aparelho roda a partida inteira e só os botões passam pela rede (`js/net.js`); a sala fica no servidor de quem a criou (`tools/lan.js` no PC, `LanServer.java` no app).

## Controles
| Ação | Teclado 1 | Teclado 2 | Controle |
|---|---|---|---|
| Mover | WASD | Setas | D-pad / analógico |
| Soco / combo | J ou clique esquerdo | Num1 ou `.` | X / Y |
| Pulo | K ou Espaço | Num2 ou `/` | A |
| Especial | L | Num3 ou `,` | B |
| Defesa (segurar) | I ou clique direito | Num4 ou Ctrl direito | LT |
| Correr (segurar) | Shift esquerdo | Shift direito | RB / RT |
| Forma humana / ranger | Tab | Num5 ou P | LB |
| Start / Pausa | Enter (ou Esc) | Num Enter / Num0 | Start |

| Golpe | Como fazer |
|---|---|
| Correr / voadora | Segurar Shift, ou dois toques para o lado / soco correndo |
| Forma humana | Tab alterna. À paisana só anda e corre; soco, pulo ou especial transformam de volta, e levar golpe também. Fica invencível durante a transformação |
| Esquiva | Dois toques para cima ou para baixo |
| Espada no ar / mergulho | Pulo + soco / pulo + baixo + soco |
| Impacto no chão | Pulo + especial (gasta meia barra) |
| Agarrar | Andar contra o inimigo. Soco x3, ou pulo para arremessar (segurar para trás inverte o lado) |
| Golpe flamejante / Super | Especial com 1 barra / com 2 barras |
| Defesa | Segurar o botão de defesa. Só para golpes de frente: o ranger toma só um pouco de dano e é empurrado. Cada golpe gasta a guarda; se ela acaba, a guarda quebra e o ranger fica tonto. A explosão de fogo do Goldar não dá para bloquear |

**Celular / tablet:** durante a partida aparecem controles de toque. À esquerda fica um analógico (ele nasce onde o dedo encosta; dois toques rápidos para o lado correm). À direita ficam SOCO, PULO, ESPECIAL, DEFESA, CORRER (segurar) e MORFAR, e o PAUSA fica embaixo do HUD. Quem joga pelo toque é o jogador do Teclado 1. Nos menus, basta tocar nas opções. Com o celular em pé, aparece um aviso para girar. Para ver os controles no PC, use `?touch=1`.

Em **Configurações** (menu principal ou pausa) ficam os volumes (geral, música e efeitos), mudo, tela cheia, filtro CRT e vibração do controle; tudo, menos a tela cheia, fica salvo no navegador.

Os menus também funcionam com o **mouse**: clique esquerdo escolhe, clique direito volta, e as barras de volume podem ser arrastadas. Na escolha de heróis o mouse é do jogador do Teclado 1. Durante a partida, o mouse também é do Teclado 1: clique esquerdo bate e clique direito defende.

Atalhos globais: `M` deixa o jogo mudo, `F2` ativa a tela cheia e `F3` mostra o debug.

## Inventário (Modo História)
Cada save guarda o nível, os pontos, a arma e o traje de cada ranger. Abra na seleção de personagens (`I` no teclado, LT no controle, ou clique em INVENTARIO) ou na pausa, durante a fase.

- **Nível:** lutar dá experiência (6% da pontuação; os bots ganham 60% disso). O máximo é 20, e cada nível dá 2 pontos.
- **Atributos** (até 10 pontos em cada um, e dá para tirar e redistribuir quando quiser): FORÇA (+4% de dano), VIDA (+8), ESPECIAL (+5% no especial e na energia), DEFESA (-2,5% de dano recebido) e VELOCIDADE (+1,5%).
- **Armas:** três por ranger (níveis 1, 5 e 10), no formato do corpo dele: espada, lança, adagas, arco, machado ou adaga do dragão, nas cores do ranger. São modelos 3D de verdade, desenhados em pixel art: na aba ARMAS giram sozinhos, viram ao arrastar (mouse ou dedo) e VER DE PERTO abre a arma na tela inteira (a roda do mouse aproxima). Na faixa do especial a arma entra girando; nos golpes continua a arma pintada no sprite. Os convidados ainda não têm armas.
- **Trajes:** as skins da pasta `skins/` e três feitos por código para qualquer ranger: SOMBRA (nível 3), DOURADO (7) e ENERGIA PURA (12).
- **Onde não vale:** Versus, Sandbox, batalha de zords e partidas em rede usam os rangers sem melhorias.
- **Mexer nos números:** começo do `js/inventory.js`. **Desenhar uma arma nova:** `SHAPES`, em `js/forge3d.js` (o modelo 3D) e em `js/forge.js` (nomes e o desenho 2D, usado só onde não há WebGL) (a forja vem do [dotta-experiments](https://github.com/rainzrz/dotta-experiments), licença MIT).
- **Testes:** `?scene=inventory&save=1&lv=12&tab=1&row=2` (`save=1` usa um save que não é gravado; `lv` é o nível dos rangers).

## O que tem no jogo
- **Menus:** tela inicial, história, controles e tela de seleção de personagens. Cada jogador entra com o próprio teclado ou controle, e dois jogadores não podem escolher o mesmo herói.
- **Rangers:** JASON, BILLY, TRINI, KIMBERLY, ZACK e TOMMY, cada um com sprites, forma civil, armas, alcance, especial e super próprios (diferenças em `OWN`, no `js/rangers.js`).

| Ranger | Especial (1 barra) | Super (2 barras) |
|---|---|---|
| Jason | Golpe flamejante | Pilares de fogo |
| Billy | Descarga elétrica | Tempestade de raios |
| Trini | Tornado de adagas | Furacão triplo |
| Kimberly | Chuva de bombas | Chuva de flechas |
| Zack | Machado gélido | Impacto do mastodonte |
| Tommy | Orbe do dragão | Mísseis do Dragonzord |

- **Golpes:** combo de 5, soco em avanço (andando), corrida + voadora, espada no ar, mergulho, impacto no chão, agarrão (3 socos ou arremesso; o inimigo arremessado derruba os outros), esquiva com cambalhota, especial e super.
- **Inimigos:** 7 Putties, com sprites próprios.

| Inimigo | Como luta |
|---|---|
| Putty Punk | Básico: soco, chute e combo |
| Putty Machado | Soca de perto e arremessa machados |
| Putty Bomba | Fica longe e joga bombas, que explodem quando o pavio acaba. Se apanhar, derruba a bomba |
| Putty Palhaço | Faz malabarismo enquanto espera, chuta e joga tortas |
| Putty Lâmina | Rápido: cortes, estocadas e investida |
| Putty Punho | Pesado: bloqueia golpes e tem soco esmagador |
| Mega Putty | Subchefe: muita vida e difícil de derrubar |

- **Chefe GOLDAR:** espada, soco, voadora, bola de fogo e explosão de fogo em volta (só dá para evitar pulando). Invoca Putties e entra em fúria a 50% de vida: a espada pega fogo e ele solta 3 bolas de fogo.
- **Fase:** atravessa rua neon, docas e praça. Tem travas de tela por onda, indicador "GO!", caixas e barris quebráveis com itens (vida, energia e moedas) e parallax.
- **Mais rangers, mais inimigos:** cada grupo de inimigos é multiplicado pelo número de rangers na partida (bots contam). A vida de cada inimigo cresce 50% por ranger a mais (2 rangers = x1,5; 4 = x2,5), e a do chefe é multiplicada pelo número de rangers. Só cabem 4 + 2 por ranger inimigos na tela ao mesmo tempo; os outros esperam a vez. Os números ficam em `HP_PER_RANGER` e `BOSS_HP_PER_RANGER`, no `js/game.js` (com `HP_PER_RANGER = 1`, 2 rangers = vida x2).
- **Bots:** cada bot vai num inimigo diferente (no máximo dois no mesmo, e só quando há mais rangers que inimigos). Inimigo que um jogador já está enfrentando fica para ele. Quem fica sem inimigo espera a vez um pouco afastado. Contra o chefe, cada um tem uma função. Os bots defendem boa parte dos golpes que veem chegando. Sem luta, cada um anda por conta própria: escolhe de tempos em tempos um lugar perto do grupo e alcança os outros com atraso, em vez de copiar os passos do jogador.
- **Versus (Modos Bônus):** jogador contra jogador, até 3 x 3. Na seleção, as janelas 1 a 3 são o Time Azul e as janelas 4 a 6 o Time Vermelho. Cada jogador que entra vai para o time com menos gente, e os bots completam os times (o mesmo ranger pode estar nos dois lados). A luta é numa arena parada, com uma vida por round; ganha quem vencer 2 rounds.
- **HUD por jogador:** painel do ranger (o `_painel.png` da seleção, recortado no rosto; sem painel, o capacete), vidas, pontuação, vida segmentada, medidor de especial com 2 cargas e contador de hits. O chefe tem barra própria.
- **Fim de partida:** continue com contagem regressiva, game over e tela de vitória com destaque para o MVP.
- **Entrada no meio da partida:** basta apertar Start num controle livre.

## Arte pintada (Gemini)
- **Prompts:** ficam em `ARTE_PROMPTS.md`. As imagens geradas vão em `art/raw/`, com os nomes indicados lá.
- **Gerar o pacote:** depois de adicionar ou trocar imagens, rode `python tools/process_art.py` (precisa de numpy, Pillow e scipy).
  - Ele remove o fundo magenta, separa as poses e os objetos e escala tudo.
  - O resultado é o `art/pack.js`, com as imagens embutidas, então funciona abrindo o `index.html` direto.
- **O que ainda não tiver imagem** continua com a arte procedural, sem precisar de nenhum ajuste.
- **Menu principal:** o fundo é `art/Menu/fundo.png` (16:9) e cada personagem que vai se alternando é uma imagem em `art/Menu/Personagens/` (fundo transparente, encaixada na altura da tela, a partir da esquerda; uma imagem de tela inteira também serve). O F5 atualiza. Sem imagens, aparecem um fundo desenhado e os sprites dos rangers.
- **Saves:** 3 espaços no navegador (Modo História). Um save novo escolhe antes as opções da partida (vidas infinitas, gravidade da Lua etc.). Nos Modos Bônus, Speed Run ainda mostra "EM BREVE".
- **Tela de abertura:** o fundo animado é o `art/title.gif` (640x360).
- **Para comparar com a arte antiga:** use `?noart=1`.

## Rangers (sprites)
- **Pastas:** `art/Rangers/<Time>/<Nome> _ <Cor> Ranger/`. Cada ranger é identificado por time + nome. Os seis primeiros da Mighty Morphin são quadros soltos (`idle_01.png`, `Effects/...`); os outros usam uma folha só, `_folha.png`.
- **Templates:** `art/Rangers/templates/<Cor>/` tem a folha de cada cor e a `_guia.png` (nomes e caixas, para pôr atrás da folha). Pasta de ranger vazia recebe a folha da sua cor; enquanto ninguém editar essa folha, ela acompanha o template.
- **Editar um ranger:** pinte a `_folha.png` dele, sem mudar o tamanho nem a posição dos quadros.
- **Skin:** crie uma pasta com o nome dela dentro de `skins/`. Ela recebe uma cópia da folha do ranger para pintar. Também vale pôr ali a `_folha.png` pintada em cima do template de outra cor: a skin usa as poses e os golpes desse template.
- **Tommy branco:** a folha dele é feita por `python tools/repaint_white.py`, que pinta o traje (máscara de tigre, ombreiras, punhos, cinto e a Saba) sobre a folha antiga, guardada no histórico do git. Pintou à mão? Não rode de novo, ele refaz a folha.
- **Uniformes das temporadas:** as folhas dos outros times são pintadas por `python tools/repaint_rangers.py [time ou nome]` sobre a folha da cor de cada um (mesmas poses, mesmo contorno). O desenho de cada traje está em `tools/suits.py` (capacete em grade 15x15 e peito em 17x15, uma letra por pixel); `tools/suit_engine.py` vira o desenho conforme o ângulo da pose, usando os mapas `_partes.png`, `_cabecas.json` e `_pernas.json` dos templates. Exceção: a folha do Tommy de Zeo foi pintada à parte. Para mudar um traje, edite a ficha e rode de novo; pintura feita à mão numa folha que tem ficha é sobrescrita. Depois, `python tools/pack_rangers.py`.
- **Painel da seleção:** salve a imagem quadrada como `_painel.png` na pasta do ranger (ex.: `art/Rangers/Zeo/Tommy _ Red Ranger/_painel.png`) ou na pasta da skin. Aparece só o centro: cerca de 38% da largura e 75% da altura, a partir do topo. Sem painel, aparece o sprite. Uma folha com vários rangers, um por quadro, é recortada por `python tools/cut_portraits.py folha.png 3x3 "RPM/Flynn" ...`. Na Mighty Morphin, quem não tem painel usa o do ranger da mesma cor.
- **Atualizar:** pelo `start.bat` é automático ao apertar F5. Abrindo o `index.html` direto, dê dois cliques em `ATUALIZAR_SKINS.bat` antes (ou rode `python tools/pack_rangers.py`). O resultado fica em `art/rangers.js` (lista) e `art/packs/` (sprites, carregados por time).
- **Cores, títulos e times novos:** `tools/ranger_table.py`.
- **Na seleção:** cima/baixo troca o ranger, esquerda/direita troca a skin e Tab troca a temporada (Shift volta; no controle, RB avança e LB volta). Soco confirma. No mouse, clique nas setas ou use a roda, e clique na gema para confirmar.
- **Time principal e bots:** a seleção mostra o time principal da temporada do jogador 1. Quem ninguém escolheu aparece mais escuro, como CPU, e entra na partida como bot. Quem entrar depois assume o lugar de um bot. A lista de cada temporada fica em `G.CORE`, em `js/data.js`.
- **Formato:** tela de 256x256, personagem com cerca de 62 px, olhando para a direita, pés em x=128 e y=190, fundo transparente.
- **Tempos, dano e alcance dos golpes:** `js/rangers.js`.

## Inimigos e chefes (sprites)
- **Pastas:** `art/Inimigos/Enemies - <Nome>/` e `art/Bosses/Bosses - <Nome>/`, com os nomes de arquivo originais. Cópias repetidas (`(1)`) são ignoradas.
- **Empacotar:** rode `python tools/pack_enemies.py`. Ele gera o `art/enemies.js`.
- **Personagem novo:** registre a pasta em `SHEETS` (`tools/pack_enemies.py`) e crie a ficha (vida, golpes, animações) em `js/enemies.js`. As ondas ficam em `WAVES`, no `js/game.js`.
- **Conferir as animações:** abra `tools/preview.html?c=BLADE`.

## Elenco: convidados, inimigos, chefes, NPCs, zords, cenários e galeria
Tudo que não é ranger nem putty/Goldar do jogo base. As pastas:

| Pasta | O que tem |
|---|---|
| `art/Rangers/Convidados/<Nome>/` | heróis jogáveis convidados (tartarugas, April, Casey, Splinter...). `01 [Default]` é a skin padrão; as outras pastas numeradas são skins |
| `art/Inimigos/Enemies - <Nome>/` | inimigos (os Foot Soldiers ficam numa pasta só, com uma variação por arma) |
| `art/Bosses/Bosses - <Nome>/` | chefes |
| `art/NPCs/<Nome>/` | figurantes (Bulk, Skull, Ernie, gatos, pássaros, Zordon...) |
| `art/Zords/<Nome>/` | Megazords e zords |
| `art/Cenarios/<Nome>/` | cenários em imagem (fases, dimensões, arenas) |
| `art/Cutscenes/`, `art/Interface/`, `art/Efeitos/` | figuras para a galeria |

O sufixo no nome diz de onde veio a arte: `(TMNT)`, `(SNES)`, `(SNES Filme)`, `(Genesis)`, `(Fighting Edition)`. Sem sufixo é Rita's Rewind.

- **Empacotar:** rode `python tools/pack_cast.py`. Ele refaz só o que mudou (`--all` refaz tudo) e gera:
  - `art/elenco.js`: a lista;
  - `art/elenco/<id>.js`: um atlas por personagem, carregado só quando é usado;
  - `art/elenco/cenarios/`: as camadas recortadas dos cenários que vêm numa folha só.
- **Quadros soltos:** uma pasta com arquivos `Nome_00.png`. `Attack2_05-06.png` vale para os quadros 5 e 6.
- **Folha única:** um PNG com todos os quadros. O `tools/slice_sheet.py` recorta a folha, e cada linha vira uma animação (`r01`, `r02`...). O `_anims.json` da pasta diz quais quadros formam cada animação, por exemplo `{"idle": "r01:1", "walk": "r01:3-8", "attack1": "r03:1,2,5"}`; o que ele não cita (efeitos, créditos, paletas) fica fora do jogo. `"A + B"` desenha B atrás de A (asas), `"A ^ B"` na frente, `"_flip": true` serve para folhas viradas para a esquerda e `"_gap": 1` para desenhos quase encostados. O `_key.json` lista outras cores de fundo a apagar. Nomes que o jogo usa: `idle walk run jump jumpfall block hurt hurt2 fall bounce down getup stun death taunt warp turn`, `attack1`..., `attackfinisher`, `attackspecial1`, `kick`, `shoot`, `chargeattack`. Sem `walk`, o NPC fica parado no lugar e o lutador anda com um passo simples. Para conferir o recorte, rode `python tools/slice_sheet.py folha.png previa.png`.
- **Golpes e animações:** saem dos nomes das animações (`roles` em `tools/pack_cast.py`, `anims` e `move` em `js/cast.js`). Exemplos: `Idle` = parado; `Attack`, `Attack2` e `AttackFinisher` = combo; `Hitstun` = apanhando; `Knockdown*` = caindo. Os golpes de quem vem de folha ficam aproximados.
- **Skins:** guardadas como troca de cores. Só a `01 [Default]` dos convidados vai para o git; as outras pastas de skin ficam no seu computador (`.gitignore`). O mapa de cores delas é salvo em `_skins.json`, na pasta do convidado, e vai para o git.
- **Foot Soldiers:** o corpo de `Foot/` é recolorido com a paleta de cada arma (`_paletas.json`), e as poses com arma vêm das pastas `[Arma, Merged]`.
- **Na seleção:** os convidados são o último time (aperte Tab até CONVIDADOS). As setas dos lados trocam a skin.

## Sandbox
Fica no menu **MODOS BONUS > SANDBOX (TESTAR TUDO)**.
- **Abas:** CENARIO, HEROI, INIMIGOS, CHEFE, NPCS e GALERIA. Troque de aba com Q/E ou com um clique.
- **Escolher:** clique escolhe e o botão direito tira. Nos inimigos, cada clique soma mais um, até 9.
- **Skins de convidado:** clique de novo no convidado escolhido para passar a próxima skin.
- **Prévia:** mostra cada animação. As setas ou um clique na prévia trocam a animação, ou a figura na galeria.
- **JOGAR:** entra no jogo com o que foi escolhido.
  - Não há ondas e as vidas são infinitas.
  - Os inimigos e o chefe voltam pouco depois de vencidos.
  - Conquistas não contam.
  - PAUSA > SAIR volta para o sandbox.
- **Zords:** ficam na aba HEROI, depois dos convidados. São mais lentos e pesados que os outros heróis.

## Módulos visuais (`js/r3d/`)
Cada efeito é um módulo independente, registrado com `G.R3.use({ name, build(lib), update(lib, t, camX, dyn, req) })`.
O `lib` é o kit que o `render3d.js` entrega aos módulos: cena, câmera, materiais, luzes, partículas e o layout da fase.
Se um módulo falhar, só ele é desligado. Para desligar um módulo na URL, use `?no<nome>=1`:

| Módulo | O que faz | Desligar |
|---|---|---|
| `wetfloor.js` | Reflexo planar (o `Reflector` do three.js) renderizado em baixa resolução para manter o pixel. Passa por uma máscara de umidade: película de água no asfalto (reflexo esticado na vertical, com ondulação) e poças que espelham. | `?nowetfloor=1` |
| `street.js` | Letreiros neon verticais com luz própria e pisca-pisca, varal de lâmpadas (um `InstancedMesh` que balança com o vento), meio-fio 3D, decalques no asfalto (faixa de pedestre, bueiros, ralos, rachaduras, manchas de óleo), vapor dos bueiros e silhuetas em primeiro plano. | `?nostreet=1` |
| `atmos.js` | Nuvens em pixel que se movem sobre o céu pintado, névoa rasteira, raios de sol, palmeiras balançando (curvatura no vertex shader), folhas ao vento e mariposas nos postes. | `?noatmos=1` |
| `charlight.js` | Luz de recorte neon na silhueta, colorida pelas 2 luzes mais próximas. Não age sobre sprites que já têm contorno desenhado (hoje, todos os personagens). | `?nocharlight=1` |

- **Pós-processamento:** bloom; tilt-shift; nitidez leve na faixa em foco; aberração cromática; color grading em tons divididos (sombras violeta, altas luzes pêssego); granulação; vinheta.
- **Personagens em grade de pixels:** cada pixel da arte ocupa um quadrado exato de N×N pixels da tela (N inteiro, igual em qualquer profundidade; `gridSprite` em `render3d.js`). Eles não recebem desfoque, nitidez, aberração, granulação nem o brilho do bloom, e a luz é uma só por sprite, para as cores da arte não se misturarem.
- **Desempenho:** `&rw=320` baixa a resolução do reflexo. O padrão é 480.

## Estrutura
```
js/core.js      utilidades, constantes e transições
js/font.js      fonte bitmap 5x7
js/sprites.js   desenhos pequenos feitos de texto (itens, caixas, barris)
js/data.js      textos da história e do chefe
js/enemies.js   inimigos e chefe: sprites, animações, golpes e atributos
js/audio.js     trilha sonora (tabela TRACKS → art/Soundtracks), SFX (WebAudio) e chiptune de reserva
js/forge3d.js   armas em 3D com acabamento de pixel art (modelos, metal, luzes, contorno)
js/sfx.js       efeitos gravados (variações, volume de cada um, estéreo) e o ambiente de cada fase (`amb.snd` em js/story.js)
js/input.js     2 teclados + 4 gamepads (+ mouse do Teclado 1 na partida)
js/touch.js     controles de toque do celular (apertam as teclas do Teclado 1)
js/settings.js  menu de configurações e preferências salvas
js/stage.js     cenário procedural (pinturas pixel-art + layout usado pelo 3D)
js/art.js       carrega art/pack.js (cenário e objetos)
js/rangers.js   rangers: sprites, troca de cor, animações, golpes e efeitos
js/render3d.js  renderizador three.js: cenário 3D, sprites iluminados, partículas, luzes e pós-processamento
js/r3d/         módulos visuais (reflexos, rua, atmosfera, luz nos personagens)
vendor/         three.js empacotado (funciona offline e abrindo o index.html direto)
js/entities.js  lutadores, IA, chefe, projéteis, itens, objetos quebráveis e partículas
js/hud.js       HUD
js/scenes.js    menus e telas
js/select.js    tela de escolha de personagem
js/bot.js       rangers controlados pelo computador
js/game.js      cena de jogo (câmera, ondas, chefe, pausa, continue)
js/cast.js      elenco (art/elenco.js): convidados jogáveis, inimigos, chefes, NPCs e cenários em imagem
js/sandbox.js   sandbox: tabela de escolha e partida de teste
js/intro.js     abertura das fases: o time chega à paisana, toca o tema da temporada da maioria (tabela TEAMS) e cada um morfa com fogo e raio da sua cor
js/main.js      loop de 60 Hz fixo, escala e hooks de teste
tools/          gerador Gemini (gen.py), preview de sprites, screenshot headless e three-build/
```

Para regerar o `vendor/three.bundle.js`, rode `cd tools/three-build && npm install && npx esbuild entry.js --bundle --minify --format=iife --outfile=../../vendor/three.bundle.js`.

## Testes automáticos (por parâmetros na URL)
- `?scene=game&p2=1&bot=1&sim=3000&freeze=1&debug=1`: dois bots jogam 3000 ticks.
- `&wave=5`: começa direto na luta com o chefe.
- `&cpu=N`: N bots no time. `&vs=1`: versus, com os times alternados (`?scene=game&vs=1&cpu=5` = 3 x 3). `?scene=select&vs=1` abre a seleção do versus.
- `?touch=1`: mostra os controles de toque no PC.
- `&h=0..5` e `&h2=0..5`: escolhem os heróis.
- `?keys=10:Enter,80:Enter,...`: aperta teclas em ticks definidos.
- `&meter=100`, `&squad=3` (telas de vitória/game over), `&seen=1` (lista os golpes usados pelos bots), `&stop=throw:12` (pausa no momento do golpe, também dos inimigos: `bfire:10`, `bomb:5`).
- `&every=7`: durante o `sim`, renderiza a cada 7 ticks (testa o renderer 3D).
- `?2d=1`: força o renderizador 2D antigo.
- `&nopost=1`: desliga o pós-processamento.
- `&bs=0.4&bt=2.4`: ajustam a força e o limiar do bloom.
- `&dz=3&by=178`: ajustam a profundidade e o ângulo da câmera.
- `&intro=0`: entra na fase sem a abertura.
- `?scene=sandbox&sb=stage:<id>,hero:<id>*<skin>,enemy:<id>*3,boss:<id>,npc:<id>,go:1&sbsim=600`: monta o sandbox e entra jogando por 600 ticks. Use o número do ranger, como `hero:0`, ou o id do elenco, como `hero:conv-leonardo*2`. Os ids estão em `art/elenco.js`.
- `?scene=select&team=27`: os bots da seleção usam o time 27 (os convidados).
- Screenshot: `sh tools/shot.sh saida.png "scene=game&sim=300&freeze=1" 5000`.
