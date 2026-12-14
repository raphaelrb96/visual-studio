export type EffectPresetCategory = 'Atrás de você' | 'Movimento' | 'Na tela' | 'Visual';

export interface EffectPreset {
  id: string;
  num: string;
  name: string;
  category: EffectPresetCategory;
  summary: string;
  promptBlock: string;
  thumbSvg: string;
}

const BASE_PERSON = `<rect width="56" height="36" rx="4" fill="#111827"/><circle cx="28" cy="15" r="5.5" fill="#475569"/><path d="M18 33c0-5.5 4.5-9 10-9s10 3.5 10 9" fill="#475569"/>`;

export const STUDIO_EFFECT_PRESETS: EffectPreset[] = [
  // === ATRÁS DE VOCÊ (6) ===
  {
    id: 'orbit',
    num: '01',
    name: '/orbit',
    category: 'Atrás de você',
    summary: 'Ícones de apps/ferramentas orbitando em 3D ao redor do sujeito (frente e trás).',
    promptBlock:
      'Preset /orbit: Ícones/elementos gráficos flutuantes orbitando em trajetória elíptica 3D ao redor do sujeito central. Use profundidade Z real (sujeito rotoscopado em L2; ícones passam atrás em L1 com escala menor e leve blur, e na frente em L3 com brilho e escala maior). Movimento contínuo suave (senoidal/orbital).',
    thumbSvg: `<svg viewBox="0 0 56 36">${BASE_PERSON}<ellipse cx="28" cy="18" rx="20" ry="7" fill="none" stroke="#60a5fa" stroke-width="0.9" stroke-dasharray="2 2"/><circle cx="10" cy="16" r="2.5" fill="#f59e0b"/><circle cx="46" cy="19" r="2.5" fill="#ec4899"/><circle cx="20" cy="24" r="2.2" fill="#34d399"/><circle cx="38" cy="12" r="2.2" fill="#818cf8"/></svg>`,
  },
  {
    id: 'spotlight',
    num: '03',
    name: '/spotlight',
    category: 'Atrás de você',
    summary: 'Tipografia 3D/iluminada em âmbar quente brilhando atrás do sujeito.',
    promptBlock:
      'Preset /spotlight: Texto-chave gigante em caixa alta atrás do sujeito (L1) com brilho quente âmbar/dourado (glow + rim light suave) e leve extrusão/profundidade, enquanto o sujeito permanece recortado à frente (L2) recebendo luz de recorte quente nas bordas.',
    thumbSvg: `<svg viewBox="0 0 56 36"><rect width="56" height="36" rx="4" fill="#111827"/><text x="28" y="21" text-anchor="middle" font-size="11" font-weight="900" fill="#fbbf24" opacity="0.9">GLOW</text><circle cx="28" cy="16" r="5" fill="#334155" stroke="#fbbf24" stroke-width="0.8"/><path d="M19 33c0-5 4-8.5 9-8.5s9 3.5 9 8.5" fill="#334155"/></svg>`,
  },
  {
    id: 'backdrop-word',
    num: '05',
    name: '/backdrop-word',
    category: 'Atrás de você',
    summary: 'Palavra gigante em branco sólido ocupando toda a largura atrás do sujeito.',
    promptBlock:
      'Preset /backdrop-word: Palavra de impacto única em tipografia sans-serif ultra-pesada, branco sólido, caixa alta, ocupando quase 100% da largura do quadro na camada L1 atrás do sujeito rotoscopado (L2). Entrada com scale-in seco ou slide vertical rápido.',
    thumbSvg: `<svg viewBox="0 0 56 36"><rect width="56" height="36" rx="4" fill="#111827"/><text x="28" y="23" text-anchor="middle" font-size="13" font-weight="900" fill="#ffffff" letter-spacing="-0.5">EDITA</text><circle cx="28" cy="16" r="5" fill="#475569"/><path d="M19 33c0-5 4-8.5 9-8.5s9 3.5 9 8.5" fill="#475569"/></svg>`,
  },
  {
    id: 'lineup',
    num: '13',
    name: '/lineup',
    category: 'Atrás de você',
    summary: 'Cartas/cards numerados abertos em leque atrás da cabeça do sujeito.',
    promptBlock:
      'Preset /lineup: Série de 3 a 5 cards/cartas inclinados em arco (leque simétrico) posicionados atrás da cabeça/ombros do sujeito (L1). Cada card entra em sequência rápida (stagger 3-4 frames) com rotação angular (-20° a +20°) e sombra suave.',
    thumbSvg: `<svg viewBox="0 0 56 36"><rect width="56" height="36" rx="4" fill="#111827"/><rect x="11" y="7" width="9" height="13" rx="1.5" fill="#e2e8f0" transform="rotate(-18 15 13)"/><rect x="23.5" y="5" width="9" height="13" rx="1.5" fill="#f8fafc"/><rect x="36" y="7" width="9" height="13" rx="1.5" fill="#e2e8f0" transform="rotate(18 40 13)"/><circle cx="28" cy="18" r="5" fill="#334155"/><path d="M19 34c0-5 4-8 9-8s9 3 9 8" fill="#334155"/></svg>`,
  },
  {
    id: 'led-sign',
    num: '17',
    name: '/led-sign',
    category: 'Atrás de você',
    summary: 'Letreiro de matriz de LEDs brilhante (âmbar/vermelho) atrás do sujeito.',
    promptBlock:
      'Preset /led-sign: Letreiro luminoso estilo painel de matriz de pontos LED (dot-matrix) em âmbar/vermelho brilhante com glow difuso posicionado atrás do sujeito (L1), sobre fundo escuro. Pode piscar/pulsar sutilmente como placa "NO AR".',
    thumbSvg: `<svg viewBox="0 0 56 36"><rect width="56" height="36" rx="4" fill="#0b0f19"/><text x="28" y="20" text-anchor="middle" font-size="10" font-weight="800" fill="#f97316" letter-spacing="1">NO AR</text><circle cx="28" cy="17" r="4.8" fill="#334155"/><path d="M19 33c0-5 4-8 9-8s9 3 9 8" fill="#334155"/></svg>`,
  },
  {
    id: 'huge-strike',
    num: '20',
    name: '/huge-strike',
    category: 'Atrás de você',
    summary: 'Palavra editorial gigante atrás do sujeito riscada por um traço vermelho.',
    promptBlock:
      'Preset /huge-strike: Palavra editorial grande em serifada elegante (branca) atrás do sujeito (L1), cortada horizontalmente por uma linha/traço vermelho vibrante desenhado da esquerda para a direita (wipe rápido de 8-12 frames) indicando negação ou superação.',
    thumbSvg: `<svg viewBox="0 0 56 36"><rect width="56" height="36" rx="4" fill="#111827"/><text x="28" y="22" text-anchor="middle" font-size="12" font-family="Georgia,serif" fill="#f8fafc">Manual</text><circle cx="28" cy="16" r="4.8" fill="#475569"/><path d="M19 33c0-5 4-8 9-8s9 3 9 8" fill="#475569"/><line x1="6" y1="18" x2="50" y2="18" stroke="#ef4444" stroke-width="2.2"/></svg>`,
  },

  // === MOVIMENTO (5) ===
  {
    id: 'locked-on',
    num: '02',
    name: '/locked-on',
    category: 'Movimento',
    summary: 'Mira/retícula de rastreamento travada no rosto do sujeito.',
    promptBlock:
      'Preset /locked-on: Cantoneiras de mira/foco de câmera ([ ]) travadas ao redor do rosto/cabeça do sujeito, acompanhando micro-movimentos (face tracking). Entrada com snap rápido de fora para dentro e pulso sutil de travamento.',
    thumbSvg: `<svg viewBox="0 0 56 36">${BASE_PERSON}<path d="M20 11h-2v2m18-2h2v2M20 21h-2v-2m18 2h2v-2" fill="none" stroke="#22c55e" stroke-width="1.4"/></svg>`,
  },
  {
    id: 'rabbit-hole',
    num: '06',
    name: '/rabbit-hole',
    category: 'Movimento',
    summary: 'Túnel recursivo infinito (efeito Droste) com quadros girando em profundidade.',
    promptBlock:
      'Preset /rabbit-hole: Efeito túnel recursivo (Droste) com múltiplos quadros concêntricos do próprio vídeo recuando em profundidade com leve rotação progressiva e bordas finas luminosas, criando sensação de imersão/queda rápida.',
    thumbSvg: `<svg viewBox="0 0 56 36"><rect width="56" height="36" rx="4" fill="#0b0f19"/><rect x="6" y="4" width="44" height="28" fill="none" stroke="#94a3b8" stroke-width="0.9"/><rect x="12" y="8" width="32" height="20" fill="none" stroke="#94a3b8" stroke-width="0.9" transform="rotate(6 28 18)"/><rect x="18" y="12" width="20" height="12" fill="none" stroke="#fbbf24" stroke-width="0.9" transform="rotate(12 28 18)"/></svg>`,
  },
  {
    id: 'phone-fan',
    num: '09',
    name: '/phone-fan',
    category: 'Movimento',
    summary: 'Leque de telas/cards de celular abertos em arco sobre fundo claro.',
    promptBlock:
      'Preset /phone-fan: 3 a 5 telas verticais (mockups de celular/Reels) abertas em leque/arco no centro sobre fundo claro limpo, com título curto em caixa alta no topo. Animação de abertura em leque com spring suave e leve parallax.',
    thumbSvg: `<svg viewBox="0 0 56 36"><rect width="56" height="36" rx="4" fill="#f1f5f9"/><rect x="13" y="10" width="10" height="18" rx="2" fill="#1e293b" transform="rotate(-14 18 19)"/><rect x="23" y="8" width="10" height="19" rx="2" fill="#0f172a"/><rect x="33" y="10" width="10" height="18" rx="2" fill="#1e293b" transform="rotate(14 38 19)"/></svg>`,
  },
  {
    id: 'swipe',
    num: '11',
    name: '/swipe',
    category: 'Movimento',
    summary: 'Transição/comparação em tela dividida com linha vertical e alça central.',
    promptBlock:
      'Preset /swipe: Divisão vertical antes/depois (split-screen wipe) com linha divisória fina branca e círculo/alça central deslizando horizontalmente com easing exponencial para revelar a nova cena ou estado.',
    thumbSvg: `<svg viewBox="0 0 56 36">${BASE_PERSON}<rect x="28" y="0" width="28" height="36" fill="#0f172a" opacity="0.55"/><line x1="28" y1="0" x2="28" y2="36" stroke="#ffffff" stroke-width="1.4"/><circle cx="28" cy="18" r="3" fill="#ffffff"/></svg>`,
  },
  {
    id: 'tap',
    num: '12',
    name: '/tap',
    category: 'Movimento',
    summary: 'Pílula/botão interativo com micro-animação de clique/toque.',
    promptBlock:
      'Preset /tap: Pílula de UI branca/clara flutuante com texto curto de ação e ícone de cursor/toque, executando micro-animação de pressionar (scale 1 -> 0.92 -> 1.0) sincronizada com SFX de click seco.',
    thumbSvg: `<svg viewBox="0 0 56 36">${BASE_PERSON}<rect x="14" y="22" width="28" height="8" rx="4" fill="#ffffff"/><circle cx="36" cy="26" r="2.2" fill="#f97316"/></svg>`,
  },

  // === NA TELA (6) ===
  {
    id: 'comment-box',
    num: '04',
    name: '/comment-box',
    category: 'Na tela',
    summary: 'Caixa de comentário/input social sobreposta na parte inferior da tela.',
    promptBlock:
      'Preset /comment-box: Overlay de caixa de comentário estilo rede social na parte inferior (L3), com avatar/nome, campo de texto digitado ou destaque e botão de ação azul/vibrante. Entrada com slide-up + spring curto.',
    thumbSvg: `<svg viewBox="0 0 56 36">${BASE_PERSON}<rect x="6" y="24" width="44" height="8" rx="2.5" fill="#ffffff"/><rect x="38" y="25.5" width="10" height="5" rx="1.5" fill="#3b82f6"/></svg>`,
  },
  {
    id: 'glass-widgets',
    num: '07',
    name: '/glass-widgets',
    category: 'Na tela',
    summary: 'Cards/widgets translúcidos (glassmorphism) com gráficos e métricas flutuando.',
    promptBlock:
      'Preset /glass-widgets: Cards de interface translúcidos (glassmorphism: fundo semitransparente, backdrop-blur, borda fina 1px clara) exibindo mini gráficos, barras ou status ao redor do sujeito (L3), com entrada escalonada suave.',
    thumbSvg: `<svg viewBox="0 0 56 36">${BASE_PERSON}<rect x="5" y="6" width="16" height="12" rx="2" fill="#ffffff" fill-opacity="0.22" stroke="#ffffff" stroke-opacity="0.4" stroke-width="0.7"/><rect x="36" y="8" width="15" height="14" rx="2" fill="#ffffff" fill-opacity="0.22" stroke="#ffffff" stroke-opacity="0.4" stroke-width="0.7"/></svg>`,
  },
  {
    id: 'todo',
    num: '10',
    name: '/todo',
    category: 'Na tela',
    summary: 'Card de checklist / lista de tarefas lateral com itens sendo marcados.',
    promptBlock:
      'Preset /todo: Card claro flutuante na lateral com lista de 3 a 4 itens (to-do list). Cada item ganha checkmark animado em sequência sincronizada com a fala.',
    thumbSvg: `<svg viewBox="0 0 56 36">${BASE_PERSON}<rect x="36" y="5" width="16" height="24" rx="2" fill="#f8fafc"/><circle cx="40" cy="11" r="1.5" fill="#22c55e"/><line x1="43" y1="11" x2="49" y2="11" stroke="#334155" stroke-width="1.2"/><circle cx="40" cy="17" r="1.5" fill="#22c55e"/><line x1="43" y1="17" x2="49" y2="17" stroke="#334155" stroke-width="1.2"/></svg>`,
  },
  {
    id: 'split-headline',
    num: '14',
    name: '/split-headline',
    category: 'Na tela',
    summary: 'Layout dividido com barra superior clara e palavra-chave destacada.',
    promptBlock:
      'Preset /split-headline: Composição dividida com faixa superior clara/creme contendo headline limpa e palavra-chave destacada em pílula/cor de acento, acima do vídeo principal.',
    thumbSvg: `<svg viewBox="0 0 56 36"><rect width="56" height="36" rx="4" fill="#111827"/><rect width="56" height="13" rx="2" fill="#f1f5f9"/><rect x="30" y="4" width="16" height="5" rx="1.5" fill="#f97316"/><circle cx="28" cy="23" r="4.5" fill="#475569"/><path d="M20 35c0-4 3.5-7 8-7s8 3 8 7" fill="#475569"/></svg>`,
  },
  {
    id: 'reject-stamp',
    num: '15',
    name: '/reject-stamp',
    category: 'Na tela',
    summary: 'Carimbo vermelho desgastado ("REPROVADO") batendo inclinado na tela.',
    promptBlock:
      'Preset /reject-stamp: Carimbo retangular vermelho com textura grunge/desgastada e borda dupla, inclinado (-12°), batendo no centro da tela com scale-down rápido (1.6 -> 1.0) + micro camera-shake de 3 frames e SFX de impacto.',
    thumbSvg: `<svg viewBox="0 0 56 36">${BASE_PERSON}<rect x="11" y="13" width="34" height="10" rx="1.5" fill="none" stroke="#ef4444" stroke-width="1.8" transform="rotate(-12 28 18)"/><text x="28" y="20" text-anchor="middle" font-size="6.5" font-weight="900" fill="#ef4444" transform="rotate(-12 28 18)">REPROVADO</text></svg>`,
  },
  {
    id: 'tape-label',
    num: '19',
    name: '/tape-label',
    category: 'Na tela',
    summary: 'Faixa/etiqueta adesiva amarela inclinada na base com texto em caixa alta.',
    promptBlock:
      'Preset /tape-label: Faixa estilo fita adesiva/etiqueta amarela vibrante com texto preto em caixa alta e fonte bold/industrial, levemente inclinada na parte inferior da tela (L3), entrando com wipe lateral rápido.',
    thumbSvg: `<svg viewBox="0 0 56 36">${BASE_PERSON}<rect x="6" y="24" width="44" height="6" fill="#eab308" transform="rotate(-3 28 27)"/><line x1="12" y1="27" x2="44" y2="27" stroke="#111827" stroke-width="1.4" stroke-dasharray="6 2" transform="rotate(-3 28 27)"/></svg>`,
  },

  // === VISUAL (3) ===
  {
    id: 'moody',
    num: '08',
    name: '/moody',
    category: 'Visual',
    summary: 'Color grade escuro, dramático, dessaturado e com vinheta forte.',
    promptBlock:
      'Preset /moody: Tratamento visual cinematográfico escuro (low-key): sombras profundas, contraste elevado, saturação reduzida/fria, vinheta acentuada nas bordas e foco de luz suave apenas no rosto/objeto principal.',
    thumbSvg: `<svg viewBox="0 0 56 36"><rect width="56" height="36" rx="4" fill="#090a0d"/><circle cx="28" cy="15" r="5" fill="#334155"/><path d="M19 33c0-5 4-8.5 9-8.5s9 3.5 9 8.5" fill="#1e293b"/></svg>`,
  },
  {
    id: 'cover-star',
    num: '16',
    name: '/cover-star',
    category: 'Visual',
    summary: 'Composição de capa de revista editorial com masthead atrás da cabeça.',
    promptBlock:
      'Preset /cover-star: Estética de capa de revista editorial: título/masthead serifado grande no topo atrás da cabeça do sujeito (L1), subtítulos editoriais finos alinhados nas laterais (L3) e moldura/margem limpa.',
    thumbSvg: `<svg viewBox="0 0 56 36"><rect width="56" height="36" rx="4" fill="#111827"/><text x="28" y="13" text-anchor="middle" font-size="9" font-family="Georgia,serif" font-weight="700" fill="#ffffff">CLAUDE</text><circle cx="28" cy="17" r="4.8" fill="#475569"/><path d="M19 33c0-5 4-8 9-8s9 3 9 8" fill="#475569"/><line x1="6" y1="20" x2="15" y2="20" stroke="#94a3b8" stroke-width="1"/><line x1="6" y1="23" x2="13" y2="23" stroke="#94a3b8" stroke-width="1"/></svg>`,
  },
  {
    id: 'place-in-grid',
    num: '18',
    name: '/place-in-grid',
    category: 'Visual',
    summary: 'Grade 3x3 colorida com o vídeo/sujeito encaixado no bloco central.',
    promptBlock:
      'Preset /place-in-grid: Grid 3x3 simétrico de blocos coloridos vibrantes com o vídeo principal encaixado no quadrado central, permitindo transições de zoom-out para revelar o grid ou zoom-in para entrar na cena.',
    thumbSvg: `<svg viewBox="0 0 56 36"><rect width="56" height="36" rx="4" fill="#111827"/><rect x="11" y="3" width="10" height="9" fill="#f97316"/><rect x="23" y="3" width="10" height="9" fill="#3b82f6"/><rect x="35" y="3" width="10" height="9" fill="#22c55e"/><rect x="11" y="13.5" width="10" height="9" fill="#a855f7"/><rect x="23" y="13.5" width="10" height="9" fill="#334155"/><rect x="35" y="13.5" width="10" height="9" fill="#eab308"/><rect x="11" y="24" width="10" height="9" fill="#ec4899"/><rect x="23" y="24" width="10" height="9" fill="#14b8a6"/><rect x="35" y="24" width="10" height="9" fill="#6366f1"/></svg>`,
  },
];
