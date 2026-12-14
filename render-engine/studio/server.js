#!/usr/bin/env node
/**
 * Motion Studio — Clean Template-to-Video Local Server
 * Uses HyperFrames (Apache 2.0), Remotion, and FFmpeg with zero npm dependencies.
 * Run: node studio/server.js  ->  http://localhost:4173
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { compileHyperFramesProject } = require('./render_compiler');

const PORT = Number(process.env.PORT || 4173);
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(__dirname, 'public');
const STYLES_DIR = path.join(ROOT, 'styles');
const PROJECTS_DIR = path.join(ROOT, 'projects');
const REFERENCES_DIR = path.join(ROOT, 'references');
const RADAR_PATH = path.join(__dirname, 'data', 'github_radar.json');
const QUEUE_PATH = path.join(PROJECTS_DIR, '_agent_queue.json');
const ELEM_PATH = path.join(STYLES_DIR, 'design_elements.json');
const SKILL_SCRIPTS = path.join(ROOT, '.agents', 'skills', 'design-system-extractor', 'scripts');

function categorizeSkill(name) {
  if (/hyperframes|remotion|motion-style|style-sampling|reverse-any/i.test(name)) return 'Vídeo & Motion';
  if (/extractor|roto|cutout/i.test(name)) return 'Extração & Rotoscopia';
  if (/humanizer|impeccable|script|media-use/i.test(name)) return 'Criação & Acabamento';
  if (/archive/i.test(name)) return 'Pesquisa & Referências';
  return 'Engenharia & Fluxo';
}

const SKILL_PT_CATALOG = {
  'design-system-extractor': {
    starred: true,
    title_pt: 'Extrator de Estilo de Vídeo',
    description_pt: 'Analisa qualquer vídeo de referência frame a frame e extrai cores, movimentos, cortes e camadas para salvar como um modelo reutilizável.',
  },
  'motion-style-replicator': {
    starred: true,
    title_pt: 'Replicador de Vídeos por Modelo',
    description_pt: 'Pega qualquer estilo salvo e recria o vídeo inteiro em um novo tema, com novos textos, cores, ativos e áudio.',
  },
  'video-script-architect': {
    starred: true,
    title_pt: 'Criador de Roteiro e Narração',
    description_pt: 'Escreve o roteiro dividido por cenas e gera a narração em voz open-source (Kokoro / Piper) sincronizada com os cortes do vídeo.',
  },
  'roto-cutout-compositor': {
    starred: true,
    title_pt: 'Recortes e Rotoscopia',
    description_pt: 'Isola produtos e pessoas com fundo transparente (canal alfa) e cria camadas de profundidade como texto atrás do objeto e explosões.',
  },
  hyperframes: {
    starred: true,
    title_pt: 'Motor de Vídeo HyperFrames',
    description_pt: 'Motor gratuito (Apache 2.0) que transforma cenas HTML/CSS/GSAP em vídeos MP4 profissionais frame a frame.',
  },
  'impeccable-visual-qa': {
    starred: true,
    title_pt: 'Revisão Visual Profissional',
    description_pt: 'Audita o vídeo renderizado quadro a quadro para garantir contraste, margens seguras, hierarquia de texto e acabamento de agência.',
  },
  'humanizer-copy': {
    starred: true,
    title_pt: 'Textos Naturais (Sem Cara de IA)',
    description_pt: 'Reescreve títulos, ganchos e roteiros para soarem humanos, diretos e envolventes, eliminando clichês robóticos.',
  },
  'archive-org-visual-db': {
    starred: false,
    title_pt: 'Banco de Vídeos Grátis (Archive.org)',
    description_pt: 'Busca filmes, comerciais retrô, texturas de película e vídeos em domínio público gratuitos no Archive.org para usar como referência ou B-roll.',
  },
  'hyperframes-cli': {
    starred: false,
    title_pt: 'Comandos do HyperFrames',
    description_pt: 'Guia técnico de linha de comando para validar, pré-visualizar e renderizar projetos no HyperFrames.',
  },
  'hyperframes-registry': {
    starred: false,
    title_pt: 'Blocos Prontos do HyperFrames',
    description_pt: 'Catálogo com mais de 400 blocos prontos de transições, legendas, gráficos e efeitos visuais para HTML.',
  },
  'media-use': {
    starred: false,
    title_pt: 'Tratamento de Mídia e Áudio',
    description_pt: 'Ajuda a obter ou tratar músicas, efeitos sonoros, imagens, correção de cor e mixagem de áudio para vídeos.',
  },
  'reverse-any-video': {
    starred: false,
    title_pt: 'Clonar Qualquer Vídeo',
    description_pt: 'Reconstrói um vídeo qualquer como projeto editável em HTML verificando quadro a quadro contra o original.',
  },
  'style-sampling': {
    starred: false,
    title_pt: 'Gerar Episódio em um Estilo',
    description_pt: 'Cria um novo episódio completo seguindo um estilo visual já comprovado (explicativo, finanças, 3D, etc.).',
  },
  'remotion-best-practices': {
    starred: false,
    title_pt: 'Boas Práticas Remotion',
    description_pt: 'Regras gerais para criar vídeos programáticos em React e TypeScript usando o motor Remotion.',
  },
  'remotion-markup': {
    starred: false,
    title_pt: 'Animações e Efeitos Remotion',
    description_pt: 'Instruções para escrever componentes visuais, interpolações e efeitos dentro do Remotion.',
  },
  'remotion-render': {
    starred: false,
    title_pt: 'Exportar MP4 no Remotion',
    description_pt: 'Comandos e configurações para renderizar o vídeo final ou imagens pelo Remotion.',
  },
  'remotion-captions': {
    starred: false,
    title_pt: 'Legendas Animadas Remotion',
    description_pt: 'Transcrição de áudio e criação de legendas sincronizadas palavra por palavra no Remotion.',
  },
  'skill-creator-studio': {
    starred: false,
    title_pt: 'Criador de Novas Skills',
    description_pt: 'Padroniza a criação e organização de novas skills dentro do seu Motion Studio.',
  },
};

function parseSkillFile(filePath, scope) {
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    let name = path.basename(path.dirname(filePath));
    let description = '';
    if (fmMatch) {
      const fm = fmMatch[1];
      const n = fm.match(/^name:\s*(.+)$/m);
      if (n) name = n[1].trim().replace(/^['"]|['"]$/g, '');
      const dBlock = fm.match(/^description:\s*>-?\r?\n([\s\S]*?)(?:\r?\n[a-zA-Z0-9_-]+:|$)/m);
      if (dBlock) {
        description = dBlock[1].replace(/\r?\n\s+/g, ' ').trim();
      } else {
        const dLine = fm.match(/^description:\s*(.+)$/m);
        if (dLine) description = dLine[1].trim().replace(/^['"]|['"]$/g, '');
      }
    }
    const body = fmMatch ? raw.slice(fmMatch[0].length).trim() : raw;
    const pt = SKILL_PT_CATALOG[name] || {};
    return {
      id: name,
      name,
      title_pt: pt.title_pt || name,
      category: categorizeSkill(name),
      scope,
      starred: Boolean(pt.starred),
      description: pt.description_pt || description,
      path: filePath.replace(/\\/g, '/'),
      body,
    };
  } catch {
    return null;
  }
}

function listAllInstalledSkills() {
  const roots = [
    { dir: path.join(ROOT, '.agents', 'skills'), scope: 'workspace' },
    { dir: path.join(require('os').homedir(), '.agents', 'skills'), scope: 'global' },
  ];
  const map = new Map();
  for (const r of roots) {
    if (!fs.existsSync(r.dir)) continue;
    for (const e of fs.readdirSync(r.dir, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const skillMd = path.join(r.dir, e.name, 'SKILL.md');
      if (!fs.existsSync(skillMd)) continue;
      const parsed = parseSkillFile(skillMd, r.scope);
      if (parsed && !map.has(parsed.id)) map.set(parsed.id, parsed);
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => Number(b.starred) - Number(a.starred) || a.category.localeCompare(b.category) || a.title_pt.localeCompare(b.title_pt)
  );
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

const jobs = new Map();

function readJsonSafe(filePath, fallback = null) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data, null, 2));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 15 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
  });
}

function safeSubpath(baseDir, relPath) {
  const resolved = path.resolve(baseDir, relPath);
  if (!resolved.startsWith(path.resolve(baseDir))) return null;
  return resolved;
}

function serveFileWithRange(req, res, filePath) {
  if (!filePath || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404);
    return res.end('Not found');
  }
  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME[ext] || 'application/octet-stream';
  const range = req.headers.range;

  if (range && (ext === '.mp4' || ext === '.webm')) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
    if (isNaN(start) || start >= stat.size) {
      res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
      return res.end();
    }
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
      'Content-Type': contentType,
    });
    return fs.createReadStream(filePath, { start, end }).pipe(res);
  }

  res.writeHead(200, { 'Content-Type': contentType, 'Content-Length': stat.size, 'Accept-Ranges': 'bytes' });
  fs.createReadStream(filePath).pipe(res);
}

function listStyleSheets(refDirRel) {
  if (!refDirRel) return [];
  const sheetsDir = safeSubpath(ROOT, path.join(refDirRel, 'sheets'));
  if (!sheetsDir || !fs.existsSync(sheetsDir)) return [];
  return fs
    .readdirSync(sheetsDir)
    .filter((f) => /\.(jpg|jpeg|png|webp)$/i.test(f))
    .sort()
    .map((f) => `/media/${refDirRel.replace(/\\/g, '/')}/sheets/${f}`);
}

function getAllStylesHydrated() {
  const regPath = path.join(STYLES_DIR, 'registry.json');
  const registry = readJsonSafe(regPath, { version: '2.0', taxonomy: { categories: [] }, styles: [] });
  const hydrated = (registry.styles || []).map((s) => {
    const dir = safeSubpath(ROOT, s.path || `styles/${s.id}`);
    return {
      ...s,
      tokens: dir ? readJsonSafe(path.join(dir, 'tokens.json')) : null,
      motion: dir ? readJsonSafe(path.join(dir, 'motion.json')) : null,
      logic: dir ? readJsonSafe(path.join(dir, 'logic.json')) : null,
      variables_schema: dir ? readJsonSafe(path.join(dir, 'variables.schema.json')) : null,
      sheets: listStyleSheets(s.reference_dir),
    };
  });
  return { ...registry, styles: hydrated };
}

function listProjects() {
  if (!fs.existsSync(PROJECTS_DIR)) return [];
  const out = [];
  for (const e of fs.readdirSync(PROJECTS_DIR, { withFileTypes: true })) {
    if (!e.isDirectory() || e.name.startsWith('_')) continue;
    const pDir = path.join(PROJECTS_DIR, e.name);
    const data = readJsonSafe(path.join(pDir, 'variables.json'));
    if (!data) continue;
    const mp4Path = path.join(pDir, 'output.mp4');
    const hasMp4 = fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 1000;
    out.push({
      ...data,
      folder: `projects/${e.name}`,
      rendered_mp4: hasMp4 ? `/media/projects/${e.name}/output.mp4` : null,
      rendered_size_kb: hasMp4 ? Math.round(fs.statSync(mp4Path).size / 1024) : null,
    });
  }
  return out;
}

function startRenderJob(body) {
  const jobId = `render_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const projectId = (body.project_id || `video_${Date.now()}`).toLowerCase().replace(/[^a-z0-9_-]+/g, '_');
  const all = getAllStylesHydrated();
  const style = all.styles.find((s) => s.id === body.style_id);
  if (!style) throw new Error('Modelo de estilo não encontrado');

  const projDir = safeSubpath(PROJECTS_DIR, projectId);
  if (!projDir) throw new Error('project_id inválido');
  fs.mkdirSync(projDir, { recursive: true });

  const proj = {
    project_id: projectId,
    project_name: body.project_name || projectId,
    style_id: style.id,
    target_engine: body.engine || 'hyperframes',
    variables: body.variables || {},
    updated_at: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(projDir, 'variables.json'), JSON.stringify(proj, null, 2));

  const job = {
    id: jobId,
    type: 'render',
    project_id: projectId,
    status: 'running',
    progress: 'Compilando cena no HyperFrames...',
    mp4_url: null,
    logs: [],
  };
  jobs.set(jobId, job);

  const { outDir } = compileHyperFramesProject(projDir, proj, style);
  const outMp4 = path.join(projDir, 'output.mp4');
  const fps = style.attributes?.fps || 24;

  job.progress = `Renderizando MP4 (${fps} fps)...`;
  const npxBin = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const child = spawn(
    npxBin,
    ['--yes', 'hyperframes', 'render', outDir, '--low-memory-mode', '--fps', String(fps), '-o', outMp4],
    { cwd: ROOT, shell: process.platform === 'win32' }
  );

  child.stdout.on('data', (d) => {
    const txt = d.toString().trim();
    if (txt) job.logs.push(txt);
  });
  child.stderr.on('data', (d) => {
    const txt = d.toString().trim();
    if (txt) job.logs.push(txt);
  });
  child.on('close', (code) => {
    if (code === 0 && fs.existsSync(outMp4)) {
      job.status = 'done';
      job.progress = 'Vídeo MP4 pronto!';
      job.mp4_url = `/media/projects/${projectId}/output.mp4?t=${Date.now()}`;
    } else {
      job.status = 'error';
      job.progress = `Falha no render (código ${code})`;
    }
  });

  return job;
}

function startExtractionJob(payload) {
  const jobId = `ext_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const job = { id: jobId, type: 'extract', style_id: '', status: 'running', progress: 'Resolvendo URL...', logs: [] };
  jobs.set(jobId, job);

  const runNode = (scriptName, args) =>
    new Promise((resolve, reject) => {
      const child = spawn('node', [path.join(SKILL_SCRIPTS, scriptName), ...args], { cwd: ROOT });
      let out = '';
      child.stdout.on('data', (d) => {
        out += d.toString();
        d.toString().split(/\r?\n/).filter(Boolean).forEach((l) => job.logs.push(l));
      });
      child.stderr.on('data', (d) => d.toString().split(/\r?\n/).filter(Boolean).forEach((l) => job.logs.push(l)));
      child.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(`${scriptName} failed (${code})`))));
    });

  (async () => {
    try {
      let targetUrl = String(payload.url || '').trim();

      // Auto-resolve archive.org/details/<id> to direct MP4
      const arcMatch = targetUrl.match(/archive\.org\/details\/([^/?#]+)/i);
      let arcTitle = '';
      if (arcMatch) {
        job.progress = 'Resolvendo MP4 no Archive.org...';
        const r = await fetch(`https://archive.org/metadata/${encodeURIComponent(arcMatch[1])}`);
        const meta = await r.json();
        arcTitle = meta?.metadata?.title || arcMatch[1];
        const mp4 = (meta.files || []).filter((f) => /\.mp4$/i.test(f.name || '')).sort((a, b) => Number(a.size || 0) - Number(b.size || 0))[0];
        if (!mp4) throw new Error('Item do Archive.org sem arquivo MP4 direto.');
        targetUrl = `https://archive.org/download/${arcMatch[1]}/${encodeURIComponent(mp4.name)}`;
      }

      job.progress = 'Baixando vídeo de referência...';
      const resolveOut = await runNode('resolve_media.js', ['--out', REFERENCES_DIR, targetUrl]);
      const lines = resolveOut.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const refDir = lines[lines.length - 1];
      if (!refDir || !fs.existsSync(refDir)) throw new Error('Falha ao localizar mídia baixada.');

      const sourceInfo = readJsonSafe(path.join(refDir, 'source.json'), {});
      const rawTitle = (payload.name || arcTitle || sourceInfo.title || path.basename(refDir)).trim();
      const displayName = rawTitle.slice(0, 46);
      const styleId = (payload.style_id || displayName)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 42) || `modelo-${Date.now()}`;
      job.style_id = styleId;

      job.progress = 'Extraindo frames, cores e telemetria...';
      await runNode('extract_video_ds.js', [refDir]);

      job.progress = 'Compilando modelo na biblioteca...';
      const summary = readJsonSafe(path.join(refDir, 'summary.json'));
      const styleDir = path.join(STYLES_DIR, styleId);
      fs.mkdirSync(styleDir, { recursive: true });

      const dom = summary?.global_colors?.dominant || [];
      const acc = summary?.global_colors?.accents || [];
      const tech = summary?.technical || { width: 720, height: 1280, fps: 30, total_frames: 150, duration_sec: 5 };
      const avgCut = summary?.avg_cut_duration_sec || tech.duration_sec;
      const isHighEnergy = avgCut < 1.4;
      const autoCategory = payload.category || (isHighEnergy ? 'Product Commercial' : 'UI & Editorial');
      const autoSubcategory = payload.subcategory || (isHighEnergy ? 'Kinetic High-Impact' : 'Continuous Motion');

      fs.writeFileSync(
        path.join(styleDir, 'tokens.json'),
        JSON.stringify({
          style_id: styleId,
          version: '2.0.0',
          canvas: { width: tech.width, height: tech.height, aspect_ratio: tech.aspect_ratio, fps: tech.fps, total_frames: tech.total_frames, duration_sec: tech.duration_sec },
          colors: {
            surface: Object.fromEntries(dom.slice(0, 5).map((c, i) => [`surface_${i + 1}`, { hex: c.hex, area_pct: c.area_pct }])),
            accent: Object.fromEntries(acc.slice(0, 4).map((c, i) => [`accent_${i + 1}`, { hex: c.hex, area_pct: c.area_pct, overridable: true }])),
          },
        }, null, 2)
      );
      fs.writeFileSync(
        path.join(styleDir, 'motion.json'),
        JSON.stringify({
          style_id: styleId,
          fps: tech.fps,
          cadence: { avg_cut_duration_sec: avgCut, scene_count: summary?.scene_count || 1 },
          curves: { primary_enter: { type: 'cubic-bezier', points: isHighEnergy ? [0.16, 1, 0.3, 1] : [0.45, 0, 0.55, 1], css: isHighEnergy ? 'cubic-bezier(0.16, 1, 0.3, 1)' : 'cubic-bezier(0.45, 0, 0.55, 1)' } },
        }, null, 2)
      );
      fs.writeFileSync(
        path.join(styleDir, 'logic.json'),
        JSON.stringify({
          style_id: styleId,
          fps: tech.fps,
          total_frames: tech.total_frames,
          scenes: (summary?.scenes || []).map((sc) => ({
            id: `scene_${String(sc.scene_id).padStart(2, '0')}`,
            frame_start: sc.start_frame,
            frame_end: sc.end_frame,
            duration_frames: sc.frame_count,
            mode: sc.avg_luminance > 150 ? 'grunge_paper' : 'dark_studio',
          })),
        }, null, 2)
      );
      fs.writeFileSync(
        path.join(styleDir, 'variables.schema.json'),
        JSON.stringify({
          $schema: 'http://json-schema.org/draft-07/schema#',
          title: displayName,
          type: 'object',
          properties: {
            brand_name: { type: 'string', title: 'Marca / Título', default: 'SUA MARCA' },
            metric_primary: { type: 'string', title: 'Destaque / Métrica', default: '10X MAIS' },
            flash_keyword: { type: 'string', title: 'Palavra de Impacto', default: 'IMPACTO' },
            accent_override: { type: 'string', title: 'Cor de Destaque', default: acc[0]?.hex || '#E6A336', format: 'color' },
            surface_dark_override: { type: 'string', title: 'Cor de Fundo', default: dom[0]?.hex || '#0F1415', format: 'color' },
          },
        }, null, 2)
      );

      const relRef = path.relative(ROOT, refDir).replace(/\\/g, '/');
      const sheets = listStyleSheets(relRef);
      await runNode('register_style.js', [
        '--id', styleId,
        '--name', displayName,
        '--category', autoCategory,
        '--subcategory', autoSubcategory,
        '--video-type', `Vertical (${tech.aspect_ratio || '9:16'})`,
        '--reference-dir', relRef,
        '--preview-video', `/media/${relRef}/video.mp4`,
        '--preview-sheet', sheets[0] || '',
        '--fps', String(tech.fps),
        '--aspect', tech.aspect_ratio || '9:16',
        '--energy', isHighEnergy ? 'high' : 'calm',
        '--tags', isHighEnergy ? 'extracted,kinetic,high-impact' : 'extracted,editorial,smooth',
        '--extra', JSON.stringify({ source_url: payload.url, duration_sec: tech.duration_sec }),
      ]);

      job.status = 'done';
      job.progress = 'Modelo pronto na biblioteca!';
    } catch (err) {
      job.status = 'error';
      job.progress = err.message;
    }
  })();

  return job;
}

const server = http.createServer(async (req, res) => {
  try {
    const parsed = new URL(req.url, `http://localhost:${PORT}`);
    const pathname = decodeURIComponent(parsed.pathname);

    if (pathname.startsWith('/media/')) {
      const rel = pathname.slice('/media/'.length);
      if (!rel.startsWith('references/') && !rel.startsWith('projects/')) {
        res.writeHead(403);
        return res.end('Forbidden');
      }
      return serveFileWithRange(req, res, safeSubpath(ROOT, rel));
    }

    if (req.method === 'GET' && pathname === '/api/styles') return sendJson(res, 200, getAllStylesHydrated());
    if (req.method === 'GET' && pathname === '/api/skills') return sendJson(res, 200, { skills: listAllInstalledSkills() });
    if (req.method === 'GET' && pathname === '/api/design-elements') return sendJson(res, 200, readJsonSafe(ELEM_PATH, { count: 0, elements: [] }));
    if (req.method === 'GET' && pathname === '/api/projects') return sendJson(res, 200, { projects: listProjects() });
    if (req.method === 'GET' && pathname === '/api/radar') return sendJson(res, 200, readJsonSafe(RADAR_PATH, {}));

    // Archive.org live search & MP4 resolver
    if (req.method === 'GET' && pathname === '/api/archive/search') {
      const q = (parsed.searchParams.get('q') || '').trim();
      const col = (parsed.searchParams.get('collection') || 'prelinger').trim();
      const parts = ['mediatype:(movies)'];
      if (col && col !== 'all') parts.push(`collection:(${col})`);
      if (q) parts.push(`(${q})`);
      const params = new URLSearchParams({ q: parts.join(' AND '), rows: '8', output: 'json' });
      ['identifier', 'title', 'year', 'downloads', 'licenseurl'].forEach((f) => params.append('fl[]', f));
      params.append('sort[]', 'downloads desc');
      const r = await fetch(`https://archive.org/advancedsearch.php?${params.toString()}`);
      const data = await r.json();
      const items = (data.response?.docs || []).map((d) => ({
        identifier: d.identifier,
        title: d.title || d.identifier,
        year: d.year || '',
        downloads: d.downloads || 0,
        license: d.licenseurl || '',
        thumbnail: `https://archive.org/services/img/${d.identifier}`,
      }));
      return sendJson(res, 200, { total: data.response?.numFound || 0, items });
    }

    if (req.method === 'GET' && pathname.startsWith('/api/archive/info/')) {
      const id = pathname.slice('/api/archive/info/'.length);
      const r = await fetch(`https://archive.org/metadata/${encodeURIComponent(id)}`);
      const data = await r.json();
      const mp4s = (data.files || [])
        .filter((f) => /\.mp4$/i.test(f.name || ''))
        .sort((a, b) => Number(a.size || 0) - Number(b.size || 0));
      const best = mp4s[0];
      return sendJson(res, 200, {
        identifier: id,
        title: data.metadata?.title || id,
        mp4_url: best ? `https://archive.org/download/${id}/${encodeURIComponent(best.name)}` : null,
      });
    }

    // Prompt -> Structured Variables (fast local mapper)
    if (req.method === 'POST' && pathname === '/api/prompt-to-vars') {
      const body = await parseBody(req);
      const prompt = String(body.prompt || '').trim();
      if (!prompt) return sendJson(res, 400, { error: 'Prompt vazio' });

      const hexMatch = prompt.match(/#[0-9a-fA-F]{6}\b/);
      const numMatch = prompt.match(/\b\d+[xX%+]?(?:\s*(?:FPS|OPS\/S|N\.m|K|M|H|MIN|SEG|X|%))?\b/i);
      const upperWords = prompt.match(/\b[A-ZÁÉÍÓÚÂÊÔÃÕ]{3,14}\b/g) || [];
      const cleanWords = prompt
        .replace(/[^\p{L}\p{N}\s#]/gu, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !/^(para|com|que|uma|uns|das|dos|nos|nas|por|estilo|video|vídeo|crie|faca|faça|gere|sobre|marca|chamada|cor)$/i.test(w));

      const brand = (upperWords[0] || cleanWords[0] || 'STUDIO').toUpperCase().slice(0, 12);
      const metric = (numMatch ? numMatch[0] : '10X MAIS').toUpperCase().slice(0, 14);
      const kw1 = (upperWords[1] || cleanWords[1] || 'IMPACTO').toUpperCase().slice(0, 12);
      const kw2 = (cleanWords[2] || 'PRO').toUpperCase().slice(0, 12);

      const colorMap = [
        [/laranja|amber|âmbar|fogo/i, '#FF5A1F'],
        [/azul|cyan|ciano|tech/i, '#2563EB'],
        [/verde|neon|esmeralda/i, '#10B981'],
        [/roxo|violeta|ia|ai/i, '#7C3AED'],
        [/vermelho|red/i, '#DC2626'],
        [/dourado|ouro|gold|amarelo/i, '#E6A336'],
      ];
      let accent = hexMatch ? hexMatch[0] : '#E6A336';
      if (!hexMatch) {
        for (const [re, hx] of colorMap) {
          if (re.test(prompt)) {
            accent = hx;
            break;
          }
        }
      }

      const isSpatial = body.style_id === 'spatial-3d-editorial-ui';
      const variables = isSpatial
        ? {
            app_brand: brand,
            feed_item_1: kw1,
            center_showcase_title: cleanWords.slice(0, 2).join(' ') || brand,
            detail_card_label: `${kw2} Edition`,
            wall_mid_override: '#A9A196',
            glow_override: '#F9E4B8',
          }
        : {
            brand_name: brand,
            metric_primary: metric,
            flash_keyword: kw1,
            float_keyword: kw2,
            metric_secondary: metric,
            hero_title_line1: brand,
            hero_title_line2: kw1,
            hud_code: '2026/AI',
            accent_override: accent,
            surface_dark_override: '#0F1415',
          };

      return sendJson(res, 200, { ok: true, project_name: `${brand} — ${kw1}`, variables });
    }

    // Agent Queue (bridges Studio prompt directly to Antigravity)
    if (req.method === 'GET' && pathname === '/api/agent-queue') {
      return sendJson(res, 200, { queue: readJsonSafe(QUEUE_PATH, []) });
    }

    if (req.method === 'POST' && pathname === '/api/agent-queue') {
      const body = await parseBody(req);
      if (!body.prompt) return sendJson(res, 400, { error: 'Prompt obrigatório' });
      fs.mkdirSync(PROJECTS_DIR, { recursive: true });
      const queue = readJsonSafe(QUEUE_PATH, []);
      const item = {
        id: queue.length + 1,
        created_at: new Date().toISOString(),
        status: 'pending',
        style_id: body.style_id || 'industrial-kinetic-collage',
        project_name: body.project_name || `Brief #${queue.length + 1}`,
        prompt: body.prompt,
        variables: body.variables || {},
      };
      queue.push(item);
      fs.writeFileSync(QUEUE_PATH, JSON.stringify(queue, null, 2));
      return sendJson(res, 201, {
        ok: true,
        item,
        chat_trigger: `Rode o brief #${item.id} da fila do Studio (projects/_agent_queue.json)`,
      });
    }

    if (req.method === 'POST' && pathname === '/api/render') {
      const body = await parseBody(req);
      const job = startRenderJob(body);
      return sendJson(res, 202, { ok: true, job });
    }

    if (req.method === 'POST' && pathname === '/api/extract') {
      const body = await parseBody(req);
      if (!body.url) return sendJson(res, 400, { error: 'URL obrigatória' });
      const job = startExtractionJob(body);
      return sendJson(res, 202, { ok: true, job });
    }

    if (req.method === 'GET' && pathname.startsWith('/api/jobs/')) {
      const job = jobs.get(pathname.slice('/api/jobs/'.length));
      if (!job) return sendJson(res, 404, { error: 'Job não encontrado' });
      return sendJson(res, 200, job);
    }

    const targetRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    return serveFileWithRange(req, res, safeSubpath(PUBLIC_DIR, targetRel));
  } catch (err) {
    return sendJson(res, 500, { error: err.message });
  }
});

server.listen(PORT, () => {
  console.log(`Motion Studio (Clean v2) rodando em http://localhost:${PORT}`);
});
