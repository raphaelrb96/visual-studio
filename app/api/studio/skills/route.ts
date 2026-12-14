import { NextResponse } from 'next/server';
import fs from 'fs';
import os from 'os';
import path from 'path';

export interface InstalledSkill {
  id: string;
  name: string;
  title_pt: string;
  category: string;
  scope: 'workspace' | 'global';
  starred: boolean;
  description: string;
  path: string;
  body: string;
}

function categorizeSkill(name: string): string {
  if (/hyperframes|remotion|motion-style|style-sampling|reverse-any/i.test(name)) return 'Vídeo & Motion';
  if (/extractor|roto|cutout/i.test(name)) return 'Extração & Rotoscopia';
  if (/humanizer|impeccable|script|media-use|viral-video/i.test(name)) return 'Criação & Acabamento';
  if (/archive/i.test(name)) return 'Pesquisa & Referências';
  return 'Engenharia & Fluxo';
}

const SKILL_PT_CATALOG: Record<
  string,
  { starred: boolean; title_pt: string; description_pt: string }
> = {
  'design-system-extractor': {
    starred: true,
    title_pt: 'Extrator de Estilo de Vídeo',
    description_pt:
      'Analisa qualquer vídeo de referência frame a frame e extrai cores, movimentos, cortes e camadas para salvar como um modelo reutilizável.',
  },
  'motion-style-replicator': {
    starred: true,
    title_pt: 'Replicador de Vídeos por Modelo',
    description_pt:
      'Pega qualquer estilo salvo e recria o vídeo inteiro em um novo tema, com novos textos, cores, ativos e áudio.',
  },
  'video-script-architect': {
    starred: true,
    title_pt: 'Criador de Roteiro e Narração',
    description_pt:
      'Escreve o roteiro dividido por cenas e gera a narração em voz open-source (Kokoro / Piper) sincronizada com os cortes do vídeo.',
  },
  'roto-cutout-compositor': {
    starred: true,
    title_pt: 'Recortes e Rotoscopia',
    description_pt:
      'Isola produtos e pessoas com fundo transparente (canal alfa) e cria camadas de profundidade como texto atrás do objeto e explosões.',
  },
  hyperframes: {
    starred: true,
    title_pt: 'Motor de Vídeo HyperFrames',
    description_pt:
      'Motor gratuito (Apache 2.0) que transforma cenas HTML/CSS/GSAP em vídeos MP4 profissionais frame a frame.',
  },
  'impeccable-visual-qa': {
    starred: true,
    title_pt: 'Revisão Visual Profissional',
    description_pt:
      'Audita o vídeo renderizado quadro a quadro para garantir contraste, margens seguras, hierarquia de texto e acabamento de agência.',
  },
  'humanizer-copy': {
    starred: true,
    title_pt: 'Textos Naturais (Sem Cara de IA)',
    description_pt:
      'Reescreve títulos, ganchos e roteiros para soarem humanos, diretos e envolventes, eliminando clichês robóticos.',
  },
  'archive-org-visual-db': {
    starred: false,
    title_pt: 'Banco de Vídeos Grátis (Archive.org)',
    description_pt:
      'Busca filmes, comerciais retrô, texturas de película e vídeos em domínio público gratuitos no Archive.org para usar como referência ou B-roll.',
  },
  'hyperframes-cli': {
    starred: false,
    title_pt: 'Comandos do HyperFrames',
    description_pt:
      'Guia técnico de linha de comando para validar, pré-visualizar e renderizar projetos no HyperFrames.',
  },
  'hyperframes-registry': {
    starred: false,
    title_pt: 'Blocos Prontos do HyperFrames',
    description_pt:
      'Catálogo com mais de 400 blocos prontos de transições, legendas, gráficos e efeitos visuais para HTML.',
  },
  'media-use': {
    starred: false,
    title_pt: 'Tratamento de Mídia e Áudio',
    description_pt:
      'Ajuda a obter ou tratar músicas, efeitos sonoros, imagens, correção de cor e mixagem de áudio para vídeos.',
  },
  'reverse-any-video': {
    starred: false,
    title_pt: 'Clonar Qualquer Vídeo',
    description_pt:
      'Reconstrói um vídeo qualquer como projeto editável em HTML verificando quadro a quadro contra o original.',
  },
  'style-sampling': {
    starred: false,
    title_pt: 'Gerar Episódio em um Estilo',
    description_pt:
      'Cria um novo episódio completo seguindo um estilo visual já comprovado (explicativo, finanças, 3D, etc.).',
  },
  'remotion-best-practices': {
    starred: false,
    title_pt: 'Boas Práticas Remotion',
    description_pt:
      'Regras gerais para criar vídeos programáticos em React e TypeScript usando o motor Remotion.',
  },
  'remotion-markup': {
    starred: false,
    title_pt: 'Animações e Efeitos Remotion',
    description_pt:
      'Instruções para escrever componentes visuais, interpolações e efeitos dentro do Remotion.',
  },
  'remotion-render': {
    starred: false,
    title_pt: 'Exportar MP4 no Remotion',
    description_pt:
      'Comandos e configurações para renderizar o vídeo final ou imagens pelo Remotion.',
  },
  'remotion-captions': {
    starred: false,
    title_pt: 'Legendas Animadas Remotion',
    description_pt:
      'Transcrição de áudio e criação de legendas sincronizadas palavra por palavra no Remotion.',
  },
  'skill-creator-studio': {
    starred: false,
    title_pt: 'Criador de Novas Skills',
    description_pt:
      'Padroniza a criação e organização de novas skills dentro do seu Motion Studio.',
  },
};

function parseSkillFile(filePath: string, scope: 'workspace' | 'global'): InstalledSkill | null {
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    let name = path.basename(path.dirname(filePath));
    let description = '';
    if (fmMatch) {
      const fm = fmMatch[1];
      const n = fm.match(/^name:\s*(.+)$/m);
      if (n) name = n[1].trim().replace(/^['"]|['"]$/g, '');
      const dLine = fm.match(/^description:\s*(.+)$/m);
      if (dLine) description = dLine[1].trim().replace(/^['"]|['"]$/g, '');
    }
    const body = fmMatch ? raw.slice(fmMatch[0].length).trim() : raw;
    const pt = SKILL_PT_CATALOG[name];
    return {
      id: name,
      name,
      title_pt: pt?.title_pt || name,
      category: categorizeSkill(name),
      scope,
      starred: Boolean(pt?.starred),
      description: pt?.description_pt || description,
      path: filePath.replace(/\\/g, '/'),
      body,
    };
  } catch {
    return null;
  }
}

export async function GET() {
  try {
    const roots: Array<{ dir: string; scope: 'workspace' | 'global' }> = [
      { dir: path.join(process.cwd(), '.agents', 'skills'), scope: 'workspace' },
      { dir: path.join(os.homedir(), '.agents', 'skills'), scope: 'global' },
    ];

    const map = new Map<string, InstalledSkill>();
    for (const r of roots) {
      if (!fs.existsSync(r.dir)) continue;
      for (const entry of fs.readdirSync(r.dir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const skillMd = path.join(r.dir, entry.name, 'SKILL.md');
        if (!fs.existsSync(skillMd)) continue;
        const parsed = parseSkillFile(skillMd, r.scope);
        if (parsed && !map.has(parsed.id)) {
          map.set(parsed.id, parsed);
        }
      }
    }

    const skills = Array.from(map.values()).sort(
      (a, b) =>
        Number(b.starred) - Number(a.starred) ||
        a.category.localeCompare(b.category) ||
        a.title_pt.localeCompare(b.title_pt)
    );

    return NextResponse.json({ skills }, { status: 200 });
  } catch (error) {
    console.error('[GET /api/studio/skills] Erro:', error);
    return NextResponse.json({ skills: [] }, { status: 500 });
  }
}
