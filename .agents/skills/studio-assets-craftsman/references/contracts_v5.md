# Contratos Técnicos v5.0 — Studio Assets Craftsman

## 1. Tokens Semânticos CSS (`--st-*`) e Classes Opt-in (`.fx-*`)

| Token / Classe | Função | Observação |
| :--- | :--- | :--- |
| `--st-bg` / `.fx-stage` | Fundo principal `360×640` | Sempre com `overflow: hidden` |
| `--st-surface`, `--st-surface-text` / `.fx-card` | Superfície de cards/janelas | Contraste WCAG garantido |
| `--st-surface-alt` / `.fx-card-alt` | Sub-blocos, itens de lista, inputs | Borda fina e raio proporcional |
| `--st-primary`, `--st-on-primary` / `.fx-pill`, `.fx-cta` | Botões, badges, destaques | Sobrescrito pelo **Brand Palette Lock** em vídeos de cliente |
| `--st-accent` / `.fx-bar`, `.fx-accent-stroke` | Barras de gráfico, arcos SVG, foco | Sobrescrito pelo **Brand Palette Lock** em vídeos de cliente |
| `.fx-media-box` + `img.fx-media-img[data-media-slot]` | Container de imagem ou vídeo | `object-fit: cover`; vira `<video>` sincronizado se a referência for `.mp4`/`.mov` |
| `.fx-bg-media` + `.fx-scrim` | Foto atmosférica de fundo | Opacidade controlada + scrim para legibilidade |
| `img.fx-sticker[data-media-slot="sticker"]` | Sticker vetorial/PNG transparente | `object-fit: contain` (nunca corta) |

---

## 2. Limites Seguros de Texto (`maxChars` — Porteiro Validador)

- `headline` / `title`: `<= 28` caracteres
- `kicker` / `badge`: `<= 20–22` caracteres
- `subtitle` / `sub`: `<= 48–52` caracteres
- `kpiValue` / `metricValue`: `<= 12` caracteres
- `items[]` (checklist): `<= 34–36` caracteres por item
- `ctaLabel`: `<= 20` caracteres

---

## 3. Catálogo Oficial de SFX Reais Verificados (`global_audio_assets`)

Use apenas estes IDs reais (já mapeados no objeto `SFX` em `extractor/batch_1_ig_01_08.js`):

- **Transição / Movimento**:
  - `WHOOSH_FAST`: `assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_whoosh_ogg`
  - `WHOOSH_ARROW`: `assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_transition_fs-786514-swoosh-v2_ogg`
  - `SWIPE`: `assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_transition_fs-702773-swipe-wav_ogg`
- **Impacto / Alerta**:
  - `IMPACT`: `assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_impact_fs-177242-cinematic-impact_ogg`
  - `STAMP_HIT`: `assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_impact_kenney-impact-impactpunch-heavy-000_ogg`
  - `RISER`: `assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_riser_fs-685256-riser-sound-effect-short-wav_ogg` *(sempre usar `maxDurationSec`)*
- **UI / Cliques / Confirmação**:
  - `POP_UI`: `assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg`
  - `CLICK_UI`: `assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_click_fs788933_ogg`
  - `CONFIRM_POS`: `assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg`
  - `NOTIF_ALERT`: `assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-001_ogg`
  - `DING_TRIANGLE`: `assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_fs-349504-triangle-open-04_ogg`
  - `GLASS_SHIMMER`: `assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-glass-001_ogg`
  - `TICK`: `assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_tick_fs384187_ogg`
- **Câmera / Papel / Digitação / Dinheiro**:
  - `CAMERA_MODERN`: `assets_audio_sfx_camera_mixkit_1430_modern_camera_shutter_ogg`
  - `PAPER_SLIDE`: `assets_audio_sfx_paper_mixkit_1530_paper_slide_ogg`
  - `PAPER_TURN`: `assets_audio_sfx_paper_mixkit_1104_page_turn_ogg`
  - `TYPING_FAST`: `assets_audio_sfx_typing_mixkit_1392_fast_laptop_typing_ogg` *(sempre usar `maxDurationSec`)*
  - `MONEY_BELL`: `assets_audio_sfx_money_mixkit_1999_cash_register_bell_ogg`
  - `MONEY_CHIME`: `assets_audio_sfx_money_mixkit_1993_coins_chime_ogg`
  - `MONEY_BLING`: `assets_audio_sfx_money_mixkit_2841_coin_win_bling_ogg`

---

## 4. Checklist Rápido de Lapidação 1-a-1

- [ ] Nenhum elemento encosta ou corta fora de `360×640` (margem segura `>= 22px`).
- [ ] Ao trocar entre estilo escuro (`neon-line`), claro (`pixar-3d`) e alto-contraste (`comic-book`), 100% dos textos continuam legíveis e nenhum componente deforma.
- [ ] Todos os `[data-media-slot]` exibem imagem/placeholder limpo sem esticar (`object-fit: cover`).
- [ ] Cada movimento marcante tem seu SFX coerente no milissegundo exato da ação.
- [ ] Firestore sincronizado e `npx tsc --noEmit` passando sem erros.
