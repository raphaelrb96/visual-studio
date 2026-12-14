# Guia de Integração: Motor de Renderização ↔ Visual Studio

Este documento define o contrato oficial entre o **Visual Studio** (aplicativo público de planejamento, roteirização, biblioteca de mídias e construtor de prompts) e o **Projeto do Motor de Renderização** (executado localmente/dedicado para renderizar vídeos e evoluir estilos, efeitos e presets).

> **Princípio de Ouro:** A IA nunca "desenha pixels soltos" no render final. Ela atua como **engenheira de parâmetros e diretora de arte**, produzindo **JSONs determinísticos** que o motor (HyperFrames / Remotion / FFmpeg) executa com precisão de frame.

---

## 1. Divisão de Responsabilidades

| Projeto | Papel | O que faz |
| :--- | :--- | :--- |
| **Visual Studio** (App Público + DB) | Cérebro, Biblioteca & Estúdio | Armazena mídias, assets, referências, documentos, roteiros, catálogo de estilos/modelos e gera o `production_bundle.json` via Construtor de Prompts. |
| **Motor de Renderização** (Local / Dedicado) | Músculo & Engenharia Visual | Consome o `production_bundle.json`, executa rotoscopia/pré-processamento, rasteriza frame-a-frame, mixa áudio, gera Contact Sheet/Visual QA, renderiza o MP4 final e **alimenta o DB do Visual Studio** com novos estilos, presets e efeitos. |

---

## 2. Contrato de Ponte (`production_bundle.json`)

Todo projeto planejado no Visual Studio exporta (ou envia) um único pacote JSON determinístico com a seguinte estrutura:

```json
{
  "meta": {
    "project_id": "proj_123",
    "fps": 30,
    "aspect_ratio": "9:16",
    "resolution": { "width": 1080, "height": 1920 },
    "style_id": "editorial-vox",
    "preset_id": "preset_01"
  },
  "assets": [],
  "variables": {},
  "logic": {},
  "motion": {},
  "fx": {},
  "audio": {}
}
```

---

## 3. As 7 Etapas do Pipeline & Contratos dos Agentes

### Etapa 1 — Ingestão & Normalização de Ativos (`AssetPrepAgent`)
- **Função:** Análise semântica dos arquivos brutos (imagens, B-rolls, logos) para decidir recorte, upscaling, remoção de fundo (`BiRefNet` / `SAM2` / `MatAnyone`) e pré-grade.
- **Execução no Motor:** Decodificação PNG/WebP com alfa, transcodificação intra-frame para B-rolls, áudio `48kHz` estéreo (LUFS) e cache *content-addressable* por hash.
- **Contrato JSON (`assets[]`):**
```json
{
  "asset_id": "hero_01",
  "asset_url": "https://...",
  "asset_type": "foto_produto",
  "needs_alpha_matte": true,
  "segmentation_target": "black running shoe",
  "recommended_model": "BiRefNet",
  "needs_upscale": false,
  "pre_grade": { "exposure": 0.1, "contrast": 1.05 }
}
```

### Etapa 2 — Resolução de Dados, Tokens & Variáveis (`BrandCopyAgent`)
- **Função:** Adaptação de copywriting da marca para caber nos limites físicos do template (`variables.schema.json`) e tradução de referências visuais em tokens semânticos (`tokens.json`: `Model Base → Marca → Projeto`).
- **Contrato JSON (`variables`):**
```json
{
  "hook_headline": "Menos peso. Mais impulso.",
  "metric_value": "+34%",
  "metric_label": "Retorno de energia",
  "cta_text": "Teste na pista"
}
```

### Etapa 3 — Compilação do Grafo de Cena & Linha do Tempo (`SceneGraphAgent`)
- **Função:** Montar a sequência de cenas (`logic.json`) em **frames inteiros** (`frame = Math.round(t * fps)`) com pilha Z explícita (`z_layers[]`: `L0` fundo até `Ln` foreground/UI) e overlap de transição (6–12 frames).
- **Regra:** Nenhuma cena com texto principal pode durar menos que 90 frames (3.0s a 30fps).
- **Contrato JSON (`logic`):**
```json
{
  "fps": 30,
  "scenes": [
    {
      "id": "scene_hook",
      "start_frame": 0,
      "end_frame": 105,
      "z_layers": [
        { "layer": "L0", "type": "solid", "token": "surface.primary" },
        { "layer": "L1", "type": "kinetic_text", "var": "{{hook_headline}}" },
        { "layer": "L2", "type": "cutout", "var": "{{hero_asset}}" }
      ]
    }
  ]
}
```

### Etapa 4 — Motor de Física, Interpolação & Áudio-Sync (`MotionChoreographerAgent`)
- **Função:** Especificação matemática de movimento (`motion.json`) com curvas `cubic-bezier(...)` ou `spring(mass, stiffness, damping)` e `beat_triggers` sincronizados com batidas do áudio.
- **Contrato JSON (`motion`):**
```json
{
  "presets": {
    "hero_enter": { "type": "spring", "mass": 1, "stiffness": 220, "damping": 18 },
    "text_slide": { "type": "cubic-bezier", "points": [0.16, 1, 0.3, 1], "duration_frames": 18 }
  },
  "beat_triggers": [
    { "frame": 45, "target": "L2", "effect": "scale_pulse", "intensity": 1.06 }
  ]
}
```

### Etapa 5 — Composição Visual, Camadas Z & Efeitos (`LookDevAgent`)
- **Função:** Converter direção estética em parâmetros numéricos seguros de pós-processamento (`fx`), garantindo contraste mínimo WCAG AA (4.5:1) e texturas com opacidade `<= 0.15`.
- **Contrato JSON (`fx`):**
```json
{
  "film_grain": { "enabled": true, "opacity": 0.08, "blend_mode": "overlay" },
  "vignette": { "intensity": 0.25, "softness": 0.6 },
  "chromatic_aberration": { "offset_px": 1.5 }
}
```

### Etapa 6 — Captura de Frames & Mixagem de Áudio (`AudioDirectorAgent`)
- **Função:** Roteiro de TTS com pausas explícitas (`[pause:Xms]`), posicionamento de SFX nas transições e *ducking* automático de BGM (`-12dB`).
- **Contrato JSON (`audio`):**
```json
{
  "tts_script": "Menos peso. [pause:250ms] Mais impulso na sua corrida.",
  "sfx_events": [
    { "timestamp_ms": 3400, "sfx_id": "whoosh_tight", "gain_db": -6 }
  ],
  "bgm_ducking_db": -12
}
```

### Etapa 7 — Encoding, Empacotamento & Visual QA (`VisualQAAgent`)
- **Execução no Motor:** Muxing FFmpeg (`H.264`, `yuv420p`, `-movflags +faststart`), validação `ffprobe` e geração de *Contact Sheet* com número do frame gravado (`drawtext`).
- **Contrato JSON (`qa_report`):**
```json
{
  "approved": false,
  "issues": [
    {
      "frame": 120,
      "severity": "high",
      "type": "text_clipping",
      "description": "Headline ultrapassa a margem direita em 1080x1920.",
      "suggested_fix": "Reduzir font_size de 72px para 60px no slot hook_headline."
    }
  ]
}
```

---

## 4. Como o Motor Alimenta o Banco de Dados do Visual Studio

O projeto do Motor tem acesso ao banco de dados do Visual Studio para:
1. **Registrar novos Estilos e Presets:** Sempre que um novo estilo visual, preset de câmera, curva de motion ou efeito `fx` for criado e validado no motor local, ele deve ser publicado no catálogo do Visual Studio (`style_id`, `preset_id`, `variables.schema.json`, `tokens.json` e thumbnail de preview).
2. **Atualizar Status & Resultados:** Projetos enviados para renderização podem ter seu `status`, `qa_report` e `output_video_url` gravados de volta no registro do projeto.
