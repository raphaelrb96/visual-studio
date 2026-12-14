export interface BrandColorSwatch {
  hex: string;
  label: string;
}

export interface BrandKit {
  id: string;
  name: string;
  dirPath: string;
  accentColor: string;
  tagline: string;
  segment: string;
  ttsPronunciation: string;
  website?: string;
  defaultVoice: string;
  defaultFormat: string;
  defaultFps: number;
  colors: {
    brand: BrandColorSwatch[];
    semantic: BrandColorSwatch[];
    surfaces: BrandColorSwatch[];
  };
  typography: {
    display: string;
    editorial: string;
    body: string;
    mono: string;
  };
  videoPrefs: {
    pacing: string;
    approvedStyle: string;
    subtitles: string;
    bgm: string;
    sfx: string;
    forbidden: string;
  };
  valueProp: {
    pillars: Array<{ title: string; desc: string }>;
    steps: Array<{ title: string; desc: string }>;
    differentials: string[];
  };
  communication: {
    tone: string;
    channels: string;
    defaultCta: string;
    region?: string;
    audience?: string;
  };
}

export const DEFAULT_BRAND_KITS: BrandKit[] = [
  {
    id: 'revendy',
    name: 'REVENDY',
    dirPath: 'brands/revendy',
    accentColor: '#1C75BC',
    tagline:
      'Transforme seu celular e acesso à internet em uma nova fonte de renda trabalhando de casa — sem gastar um centavo com estoque, sem alugar ponto comercial e sem depender de chefe.',
    segment: 'Social Commerce • Revenda Digital • Logística Própria',
    ttsPronunciation: 'Revendy = Revêndi',
    website: 'app.revendy.com.br',
    defaultVoice: 'pt-BR-ThalitaMultilingualNeural',
    defaultFormat: '9:16',
    defaultFps: 24,
    colors: {
      brand: [
        { hex: '#1C75BC', label: 'revendy blue' },
        { hex: '#3B82F6', label: 'electric blue' },
        { hex: '#38BDF8', label: 'sky cyan' },
      ],
      semantic: [
        { hex: '#10B981', label: 'pix emerald' },
        { hex: '#34D399', label: 'emerald bright' },
        { hex: '#8B5CF6', label: 'referral purple' },
        { hex: '#7C3AED', label: 'purple deep' },
        { hex: '#FACC15', label: 'bonus gold' },
        { hex: '#D97706', label: 'bronze amber' },
      ],
      surfaces: [
        { hex: '#070B14', label: 'obsidian dark' },
        { hex: '#0E1525', label: 'card dark' },
        { hex: '#F5F7FB', label: 'editorial light' },
        { hex: '#F6F4FF', label: 'lavender light' },
        { hex: '#0F172A', label: 'ink dark' },
        { hex: '#F8FAFC', label: 'text light' },
        { hex: '#94A3B8', label: 'text muted' },
      ],
    },
    typography: {
      display: 'Plus Jakarta Sans (700, 800)',
      editorial: 'Playfair Display (600, 700) — Ênfase elegante em cenas claras editoriais',
      body: 'Inter (500, 600, 700, 800) — Cards, UI simulada e legendas',
      mono: 'JetBrains Mono (600, 700, 800) — Badges, capítulos do HUD, valores monetários e contadores',
    },
    videoPrefs: {
      pacing:
        'Mínimo 4.2s — Ideal 4.5–8.5s (até 13s em escadas progressivas de metas) • Transições: iris, wipe-up, wipe-right, slide-left, slide-up, zoom-in',
      approvedStyle: 'Revendy Cinema V2 — Fintech Editorial & Motion Rico',
      subtitles: 'Frases naturais de 5 a 7 palavras (sem quebrar em blocos curtos soltos de 2–3 palavras)',
      bgm: 'Leve, moderno, limpo, positivo e comercial — ZERO peso industrial ou blues sombrio',
      sfx: 'Tátil, suave, polido e musical (whooshes leves, plucks/pops de UI, cliques discretos, sinetas Pix suaves) (-16 a -14 dB sempre abaixo da voz)',
      forbidden:
        'Cenas com menos de 3 segundos piscando rapidamente • Flashes brancos ou inversão RGB agressiva • Repetir o mesmo template ou cutout 3D em cenas seguidas • B-rolls desconexos, gráficos em inglês ou PNGs com quadriculado falso',
    },
    valueProp: {
      pillars: [
        { title: 'SEM ESTOQUE', desc: 'Nenhum centavo empatado em mercadoria — estoque físico pronto na Revendy.' },
        { title: 'SEM ALUGUEL', desc: 'Sem ponto comercial, contas fixas ou burocracia física.' },
        { title: 'SEM CHEFE', desc: 'Autonomia total de horários e ganhos direto pelo celular.' },
      ],
      steps: [
        {
          title: 'PASSO 01 • ACESSE O CATÁLOGO LOCAL',
          desc: 'Escolha produtos de giro rápido e alta demanda, já com fotos profissionais, criativos, textos prontos e botão "Criar Link de Compra" / "Vender Agora".',
        },
        {
          title: 'PASSO 02 • DIVULGUE E FECHE PELO CELULAR',
          desc: 'Publique gratuitamente no WhatsApp (Status e Grupos), Facebook Marketplace, OLX e Instagram, responda o cliente e feche o pedido com seu link oficial.',
        },
        {
          title: 'PASSO 03 • LOGÍSTICA, ENTREGA E COBRANÇA POR NOSSA CONTA',
          desc: 'Repasse o pedido à equipe Revendy: nós separamos, embalamos, entregamos na porta do cliente e cuidamos da cobrança. Pedido entregue = comissão limpa no Pix.',
        },
      ],
      differentials: [
        'Estoque físico pronto para despacho imediato',
        'Logística própria (separação, embalagem e entrega na porta do cliente)',
        'Cobrança 100% operada pela plataforma',
        'Criativos profissionais e textos prontos para copiar e vender',
      ],
    },
    communication: {
      tone: 'Direto • Próximo • Confiante • Transparente • Otimista • Orientado a resultado e autonomia',
      channels: 'WhatsApp • Facebook Marketplace • OLX • Instagram',
      defaultCta:
        'Clique no botão aqui embaixo para liberar seu acesso ao catálogo da Revendy e ao passo a passo inicial. Te vejo do lado de dentro!',
      region: 'Manaus — AM / Brasil',
      audience: 'Pessoas buscando renda extra pelo celular sem investir em estoque',
    },
  },
  {
    id: 'incomtec',
    name: 'INCOMTEC',
    dirPath: 'brands/incomtec',
    accentColor: '#DC2626',
    tagline:
      'Loja de informática e tecnologia em Manaus com estoque físico real, hardware gamer/corporativo e entrega expressa em até 30 minutos.',
    segment: 'Tecnologia • Hardware & Informática • Entrega Expressa',
    ttsPronunciation: 'Incomtec = In-com-tec; TI = T.I.; SSD = S.S.D.; RTX = R-T-X',
    website: 'incomtec.com.br',
    defaultVoice: 'pt-BR-AntonioNeural',
    defaultFormat: '9:16',
    defaultFps: 25,
    colors: {
      brand: [
        { hex: '#DC2626', label: 'incomtec red' },
        { hex: '#EF4444', label: 'alert crimson' },
        { hex: '#F97316', label: 'amber spark' },
      ],
      semantic: [
        { hex: '#22C55E', label: 'stock green' },
        { hex: '#38BDF8', label: 'tech cyan' },
      ],
      surfaces: [
        { hex: '#050405', label: 'studio noir' },
        { hex: '#141417', label: 'hardware dark' },
        { hex: '#F9F5EE', label: 'editorial cream' },
      ],
    },
    typography: {
      display: 'Space Grotesk / Plus Jakarta Sans (800)',
      editorial: 'Inter Tight (700, 800)',
      body: 'Inter (500, 600)',
      mono: 'JetBrains Mono (700) — Specs de hardware e tempo de entrega',
    },
    videoPrefs: {
      pacing: 'Dinâmico e objetivo (3.0–5.0s por cena) • Cortes secos, whip pan e zoom-in de prova',
      approvedStyle: 'Editorial Kinetic Cream & Noir / Industrial Kinetic',
      subtitles: 'Legendas de alta legibilidade com números destacados em vermelho',
      bgm: 'Tech-groove moderno com pulsação rítmica limpa',
      sfx: 'Whooshes técnicos, cliques mecânicos, impactos sutis na revelação do produto',
      forbidden: 'Promessas genéricas sem prova • Textos longos demais na tela',
    },
    valueProp: {
      pillars: [
        { title: 'ENTREGA EM 30 MIN', desc: 'Logística ágil em Manaus para você não parar sua operação ou gameplay.' },
        { title: 'ESTOQUE REAL', desc: 'Produtos pronta-entrega testados e com garantia local.' },
        { title: 'ATENDIMENTO TÉCNICO', desc: 'Consultoria direta para gamers, empresas e profissionais de T.I.' },
      ],
      steps: [
        { title: '01 • ESCOLHA SEU HARDWARE', desc: 'Catálogo completo de periféricos, SSDs, fontes, gabinetes e placas.' },
        { title: '02 • CHAME NO WHATSAPP', desc: 'Confirmação imediata de estoque e compatibilidade técnica.' },
        { title: '03 • RECEBA EM MINUTOS', desc: 'Motoboy dedicado levando até sua casa ou empresa em Manaus.' },
      ],
      differentials: [
        'Entrega expressa em até 30 minutos em Manaus',
        'Garantia real e suporte técnico local',
        'Linha gamer e corporativa pronta-entrega',
      ],
    },
    communication: {
      tone: 'Ágil • Técnico sem ser chato • Confiável • Direto ao ponto',
      channels: 'Instagram Reels • WhatsApp • TikTok • Shorts',
      defaultCta: 'Chame agora no WhatsApp da Incomtec e receba em até 30 minutos em Manaus!',
      region: 'Manaus — AM',
      audience: 'Gamers, empresas, escritórios e profissionais de T.I.',
    },
  },
  {
    id: 'amanews',
    name: 'AMANEWS',
    dirPath: 'brands/amanews',
    accentColor: '#E11D48',
    tagline:
      'Portal de notícias e jornalismo ágil do Amazonas — informação direta, visual editorial limpo e ritmo de retenção para redes sociais.',
    segment: 'Jornalismo Digital • Notícias & Atualidades',
    ttsPronunciation: 'AmaNews = Ama-Nius',
    website: 'amanews.com.br',
    defaultVoice: 'pt-BR-FranciscaNeural',
    defaultFormat: '9:16',
    defaultFps: 25,
    colors: {
      brand: [
        { hex: '#E11D48', label: 'news crimson' },
        { hex: '#0F172A', label: 'editorial navy' },
        { hex: '#FACC15', label: 'breaking yellow' },
      ],
      semantic: [
        { hex: '#38BDF8', label: 'info cyan' },
        { hex: '#10B981', label: 'verified green' },
      ],
      surfaces: [
        { hex: '#090D16', label: 'night studio' },
        { hex: '#F9F5EE', label: 'paper cream' },
      ],
    },
    typography: {
      display: 'Playfair Display / Plus Jakarta Sans (800)',
      editorial: 'Georgia / Newsreader (700)',
      body: 'Inter (500, 600)',
      mono: 'JetBrains Mono (600) — Timestamps e selos de plantão',
    },
    videoPrefs: {
      pacing: 'Ritmo jornalístico claro (3.5–6.0s por bloco) com headlines imediatas nos 3 primeiros segundos',
      approvedStyle: 'Editorial Kinetic Cream & Noir / Kinetic Grid Explainer',
      subtitles: 'Legendas limpas sincronizadas palavra por palavra com destaque em nomes e dados',
      bgm: 'Trilha editorial leve e informativa em volume baixo (-18 dB)',
      sfx: 'Sinetas discretas de plantão, papel virando, cortes secos suaves',
      forbidden: 'Sensacionalismo visual exagerado • Efeitos glitch pesados que prejudiquem leitura',
    },
    valueProp: {
      pillars: [
        { title: 'AGILIDADE LOCAL', desc: 'Cobertura em tempo real do que importa em Manaus e no Amazonas.' },
        { title: 'CLAREZA EDITORIAL', desc: 'Fatos organizados visualmente para entendimento rápido no celular.' },
        { title: 'CREDIBILIDADE', desc: 'Fontes apuradas e contexto direto sem enrolação.' },
      ],
      steps: [
        { title: '01 • MANCHETE DE IMPACTO', desc: 'Resumo visual direto nos primeiros 3 segundos.' },
        { title: '02 • CONTEXTO E DADOS', desc: 'Números, mapas e citações organizadas na tela.' },
        { title: '03 • IMPACTO PARA VOCÊ', desc: 'Conclusão prática e convite para acompanhar o portal.' },
      ],
      differentials: [
        'Linguagem jornalística moderna para Reels e Shorts',
        'Identidade visual reconhecível no primeiro frame',
      ],
    },
    communication: {
      tone: 'Informativo • Claro • Imparcial • Ágil',
      channels: 'Instagram Reels • TikTok • YouTube Shorts • Portal Web',
      defaultCta: 'Siga o AmaNews para ficar por dentro de tudo o que acontece no Amazonas.',
      region: 'Amazonas / Brasil',
      audience: 'Leitores e espectadores locais interessados em notícias rápidas',
    },
  },
];
