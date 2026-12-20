# Prompts de arte: Power Rangers: Forever Morphin

Cada imagem que você gerar no Gemini deve ser salva em **`art/raw/`** com o nome indicado (por exemplo `art/raw/bg_street.png`). Depois é só me avisar. Eu recorto, removo o fundo, monto as animações e coloco tudo no jogo.

## Regras para todas as imagens
- **Cole o prompt inteiro**, sem mudar nada. Ele já está em inglês e já inclui o bloco de estilo.
- **Proporção:** use a que vem indicada (`16:9`, `1:1`, `21:9`). Se o Gemini não oferecer uma opção de proporção, ignore.
- **Fundo magenta:** se o fundo de uma imagem de sprite sair "quase magenta", com degradê ou sombra, gere de novo. O fundo precisa ser magenta chapado (#FF00FF) para o recorte funcionar.
- **Mesmo estilo em todas:** se uma variação ficar muito diferente das outras, gere de novo. Dá para anexar uma imagem já aprovada como referência e acrescentar no fim do prompt: "Match the exact art style of the attached image."
- **Prioridade:** a seção 5 (cenários) é a que mais muda o visual. As outras podem vir depois.

---

## 1. Rangers: não usam mais prompts

Os rangers agora vêm de pastas de sprites no formato do Jason: `art/Rangers/Mighty Morphin/<Nome> _ <Cor> Ranger/`. Para adicionar um ranger ou uma skin, veja "Rangers (sprites)" no `README.md`.

## 2 e 3. Inimigos e chefe: não usam mais prompts

Vêm das pastas `art/Inimigos/` e `art/Bosses/`. Veja "Inimigos e chefes (sprites)" no `README.md`.

## 5. Cenários de fundo (21:9; se não houver essa opção, use 16:9)

O céu e o horizonte ficam no fundo do cenário 3D. Os itens do primeiro plano vêm separados nas seções 6 e 7.

### bg_street.png
```
16-bit pixel art panoramic background for a side-scrolling beat 'em up, high quality, crisp pixels, rich color. Retro synthwave sunset over a coastal neon city: dithered gradient sky from deep purple at the top to magenta, orange and gold at the horizon, a big striped retro sun half behind distant skyscrapers, a few pixel clouds lit pink from below, first stars at the top. Distant city skyline silhouettes with tiny lit windows and a few neon signs. The bottom 15% is plain dark purple ground (it will be covered). Background only: no characters, no foreground objects, no street, no text, no UI.
```

### bg_docks.png
```
16-bit pixel art panoramic background for a side-scrolling beat 'em up, high quality, crisp pixels. Night harbor: deep purple-blue starry sky with soft purple clouds, a big glowing full moon, a far city skyline across the bay with hundreds of tiny warm and cyan lit windows and a few neon accents, a large cargo ship docked on the left, a tall harbor crane silhouette. The lower 35% is calm bay water with long shimmering vertical reflections of the city lights and the moon. Background only: no pier, no characters, no foreground, no text, no UI.
```

### bg_plaza.png
```
16-bit pixel art panoramic background for a side-scrolling beat 'em up, high quality, crisp pixels. Late night in a futuristic city center: dark indigo sky with stars and a faint aurora-like purple glow, tall neon-lit skyscrapers in the distance with pink and cyan signage, a cable-stayed bridge with glowing lights on the right, a red warning glow in the sky (a villain is coming). The bottom 15% is plain dark ground (it will be covered). Background only: no characters, no foreground, no text, no UI.
```

### bg_title.png (16:9, tela inicial)
```
16-bit pixel art key art for a retro arcade game title screen, dramatic low angle: six silhouetted armored superheroes in different colors (red, blue, yellow, pink, black-gold, green) standing on a rooftop at sunset, neon city skyline behind, a huge retro striped sun, glowing magenta and cyan rim light on the heroes, a menacing giant horned warlord silhouette in the clouds above. Leave the top third relatively empty for a logo. No text.
```

---

## 6. Fachadas e estruturas (16:9, fundo magenta)

### facades_shops.png
```
16-bit pixel art building facades for a side-scrolling beat 'em up, perfectly flat front orthographic view (no perspective), crisp pixels, dark outline. Flat solid magenta background (#FF00FF), no ground, no shadows, no characters. Four separate two-story storefronts side by side with clear gaps between them: 1) a ramen noodle shop with a red awning and paper lanterns, 2) a retro arcade with a glowing neon sign and window displays, 3) a small record/music store with a purple awning, 4) a 24h convenience store with bright lit windows. Neon signs use pink, cyan and yellow glow; signs contain only short simple words: RAMEN, ARCADE, MUSIC, 24H.
```

### facade_warehouse.png
```
16-bit pixel art harbor warehouse building, perfectly flat front orthographic view, crisp pixels, dark outline. Flat solid magenta background (#FF00FF) around it, no ground, no shadows. Weathered grey corrugated metal walls, a pitched dark roof, a large closed roll-up metal shutter door in the middle with yellow-black hazard stripes at the bottom, two small warm wall lamps beside the door, a sign above the door reading "DOCK 7". Night lighting with warm lamp light on the walls.
```

### facade_plaza.png
```
16-bit pixel art futuristic civic building facade, perfectly flat front orthographic view, crisp pixels, dark outline. Flat solid magenta background (#FF00FF) around it, no ground, no shadows. A wide 3-story building with columns, rows of glowing windows, a big blank black LED screen in the center of the facade (leave the screen empty/black), neon trim in cyan and pink, a few potted palm trees at the base.
```

---

## 7. Objetos do cenário (16:9, fundo magenta)

### props.png
```
16-bit pixel art prop sprite sheet for a beat 'em up, 3/4 front view, crisp pixels, dark outline, cel shading, night lighting. Flat solid magenta background (#FF00FF), objects separated with large gaps, no shadows, no ground, no text. Objects: a wooden crate, a rusty red oil barrel with a hazard symbol, a tall harbor street lamp post with a warm glowing bulb, a short iron mooring bollard, a red fire hydrant, a tropical palm tree, a metal pier railing segment, a park bench, a stack of two wooden crates, a broken crate (destroyed pieces).
```

### containers.png
```
16-bit pixel art shipping containers, side view, flat orthographic, crisp pixels, dark outline, night lighting with purple ambient light. Flat solid magenta background (#FF00FF), separated with gaps, no ground, no shadows, no text. Four ribbed steel shipping containers in different colors: green, magenta-purple, rusty orange, blue.
```

---

## 8. Texturas do chão (1:1, sem emendas)

### tex_wood.png
```
Seamless tileable top-down texture, 16-bit pixel art, crisp pixels: dark wet wooden pier deck planks running horizontally, warm brown with purple shadows, visible nails, slight wet sheen. Uniform lighting, no perspective, no objects, edges must tile seamlessly.
```

### tex_asphalt.png
```
Seamless tileable top-down texture, 16-bit pixel art, crisp pixels: dark wet city asphalt at night, subtle cracks, small dark puddles, faint purple tint. Uniform lighting, no perspective, no road markings, no objects, edges must tile seamlessly.
```

### tex_sidewalk.png
```
Seamless tileable top-down texture, 16-bit pixel art, crisp pixels: square concrete sidewalk tiles, grey-lilac, thin dark grout lines, slight wear. Uniform lighting, no perspective, no objects, edges must tile seamlessly.
```

### tex_plaza.png
```
Seamless tileable top-down texture, 16-bit pixel art, crisp pixels: polished checkered plaza floor tiles in dark purple and lilac, slightly glossy. Uniform lighting, no perspective, no objects, edges must tile seamlessly.
```

---

## 9. Itens e efeitos (16:9, fundo magenta)

### items_fx.png
```
16-bit pixel art game effects and items sprite sheet, crisp pixels, bright glowing colors. Flat solid magenta background (#FF00FF), every element separated by large gaps, no text. Row 1 (items): a spinning gold coin, a health pickup (glowing green cross capsule), an energy core (glowing cyan crystal), a big gem. Row 2 (hit effects): a white-yellow star-shaped hit spark, an orange fiery explosion, a blue-white crescent slash arc, a grey dust/smoke puff, a pink electric impact burst, a cyan lightning bolt.
```

---

## 10. Logo (16:9, fundo magenta)

### logo.png
```
Retro 90s arcade game logo, 16-bit pixel art: the words "POWER RANGERS" in big bold chrome-metal letters with a pink-to-orange gradient, thick dark outline, a cyan glow and a small lightning accent, and below it smaller text "FOREVER MORPHIN" in yellow italic. Flat solid magenta background (#FF00FF), nothing else.
```
