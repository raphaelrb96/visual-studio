(() => {
  const state = {
    videos: [],
    skills: [],
    styles: [],
    activeView: 'home',
    skillCat: '',
    skillView: 'grid',
    styleKit: '',
    activeSkillModal: null,
    activePreviewStyle: null,
    previewEngine: null,
  };

  const $ = (sel) => document.querySelector(sel);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  // ---------- THEME TOGGLE (Light <-> Mocha Dark) ----------
  const savedTheme = localStorage.getItem('ms_theme') || 'light';
  if (savedTheme === 'mocha') document.documentElement.setAttribute('data-theme', 'mocha');
  $('#btnThemeToggle').addEventListener('click', () => {
    const isDark = document.documentElement.getAttribute('data-theme') === 'mocha';
    if (isDark) {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem('ms_theme', 'light');
    } else {
      document.documentElement.setAttribute('data-theme', 'mocha');
      localStorage.setItem('ms_theme', 'mocha');
    }
  });

  // ---------- NAVIGATION ----------
  function navigate(view) {
    state.activeView = view;
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${view}`));
    document.querySelectorAll('.seg-item[data-nav]').forEach((b) => b.classList.toggle('active', b.dataset.nav === view));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  document.querySelectorAll('[data-nav]').forEach((el) => el.addEventListener('click', () => navigate(el.dataset.nav)));

  // ---------- BOOTSTRAP DATA ----------
  async function loadAll() {
    const [projRes, skillRes, styleRes] = await Promise.all([
      api('/api/projects'),
      api('/api/skills'),
      api('/api/styles'),
    ]);

    state.styles = styleRes.styles || [];
    state.skills = skillRes.skills || [];
    const styleMap = Object.fromEntries(state.styles.map((s) => [s.id, s.name]));
    state.videos = (projRes.projects || [])
      .filter((p) => p.rendered_mp4)
      .map((p) => ({ ...p, style_name: styleMap[p.style_id] || p.style_id }))
      .sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));

    $('#hubVideosCount').textContent = `${state.videos.length} ${state.videos.length === 1 ? 'vídeo' : 'vídeos'}`;
    $('#hubSkillsCount').textContent = `${state.skills.length} skills`;
    $('#hubStylesCount').textContent = `${state.styles.length} estilos`;

    renderHomeRecentVideos();
    renderVideosModule();
    renderSkillsModule();
    renderStylesModule();
    initPromptBuilder();
  }

  // ---------- VIDEO CARD RENDERER ----------
  function videoCardHtml(v) {
    const sizeLabel = v.rendered_size_kb ? (v.rendered_size_kb >= 1024 ? `${(v.rendered_size_kb / 1024).toFixed(2)} MB` : `${v.rendered_size_kb} KB`) : 'MP4';
    return `
      <article class="video-card">
        <div class="video-thumb" data-play="${esc(v.rendered_mp4)}" data-vtitle="${esc(v.project_name || v.project_id)}">
          <video src="${esc(v.rendered_mp4)}" muted loop playsinline preload="metadata"></video>
          <span class="video-badge">${esc(v.style_name)}</span>
          <span class="video-play-tag">▶ Assistir</span>
        </div>
        <div class="video-body">
          <div>
            <div class="video-title">${esc(v.project_name || v.project_id)}</div>
            <div class="video-meta">${sizeLabel} · 9:16</div>
          </div>
          <div class="video-actions">
            <button class="pill-btn" data-use-style="${esc(v.style_id)}">Usar Estilo</button>
            <a class="pill-btn pill-primary" href="${esc(v.rendered_mp4)}" download="${esc(v.project_id)}.mp4">Baixar MP4</a>
          </div>
        </div>
      </article>`;
  }

  function bindVideoCards(container) {
    container.querySelectorAll('.video-thumb').forEach((wrap) => {
      const vid = wrap.querySelector('video');
      wrap.addEventListener('mouseenter', () => vid.play().catch(() => {}));
      wrap.addEventListener('mouseleave', () => { vid.pause(); vid.currentTime = 0; });
      wrap.addEventListener('click', () => {
        $('#modalVideo').src = wrap.dataset.play;
        $('#modalVideoTitle').textContent = wrap.dataset.vtitle;
        $('#modalVideoDownload').href = wrap.dataset.play;
        $('#playerModal').classList.remove('hidden');
      });
    });
    container.querySelectorAll('[data-use-style]').forEach((b) => {
      b.addEventListener('click', () => openPromptWithStyle(b.dataset.useStyle));
    });
  }

  function renderHomeRecentVideos() {
    const box = $('#homeRecentVideos');
    if (!state.videos.length) {
      box.innerHTML = '<p class="subtitle">Nenhum MP4 gerado ainda.</p>';
      return;
    }
    box.innerHTML = state.videos.slice(0, 4).map(videoCardHtml).join('');
    bindVideoCards(box);
  }

  // ---------- MODULE 1: MEUS VÍDEOS ----------
  function renderVideosModule() {
    const q = ($('#vidSearch').value || '').toLowerCase().trim();
    const list = state.videos.filter((v) => !q || `${v.project_name} ${v.project_id} ${v.style_name} ${v.theme || ''}`.toLowerCase().includes(q));
    $('#videosTotalCount').textContent = list.length;
    const grid = $('#videosGrid');
    grid.innerHTML = list.length ? list.map(videoCardHtml).join('') : '<p class="subtitle">Nenhum vídeo encontrado.</p>';
    bindVideoCards(grid);
  }
  $('#vidSearch').addEventListener('input', renderVideosModule);

  // ---------- MODULE 2: MINHAS SKILLS (PT-BR + ★ Principais) ----------
  function renderSkillsModule() {
    const cats = [...new Set(state.skills.map((s) => s.category))];
    const starredCount = state.skills.filter((s) => s.starred).length;
    const pills = $('#skillCatPills');

    pills.innerHTML =
      `<button class="chip ${state.skillCat === '' ? 'active' : ''}" data-scat="">Todas <small>${state.skills.length}</small></button>` +
      `<button class="chip ${state.skillCat === '__starred__' ? 'active' : ''}" data-scat="__starred__">★ Principais <small>${starredCount}</small></button>` +
      cats
        .map((c) => {
          const cnt = state.skills.filter((s) => s.category === c).length;
          return `<button class="chip ${state.skillCat === c ? 'active' : ''}" data-scat="${esc(c)}">${esc(c)} <small>${cnt}</small></button>`;
        })
        .join('');

    pills.querySelectorAll('.chip').forEach((b) =>
      b.addEventListener('click', () => {
        state.skillCat = b.dataset.scat;
        renderSkillsModule();
      })
    );

    const q = ($('#skillSearch').value || '').toLowerCase().trim();
    const list = state.skills.filter((s) => {
      if (state.skillCat === '__starred__' && !s.starred) return false;
      else if (state.skillCat && state.skillCat !== '__starred__' && s.category !== state.skillCat) return false;
      if (q && !`${s.title_pt} ${s.name} ${s.category} ${s.description}`.toLowerCase().includes(q)) return false;
      return true;
    });

    $('#skillsTotalCount').textContent = list.length;
    const grid = $('#skillsGrid');
    grid.className = `cards-grid ${state.skillView === 'compact' ? 'compact' : ''}`;
    grid.innerHTML = list
      .map(
        (s) => `
      <article class="item-card ${s.starred ? 'is-starred' : ''}" data-open-skill="${esc(s.id)}" style="cursor:pointer;">
        <div class="item-head">
          <span class="item-cat">${esc(s.category)}</span>
          ${s.starred ? '<span class="star-badge">★ Principal</span>' : `<span class="count-pill">${esc(s.scope)}</span>`}
        </div>
        <h3 class="item-title">${esc(s.title_pt || s.name)}</h3>
        <div class="skill-slug">${esc(s.name)}</div>
        <p class="item-desc">${esc(s.description || '')}</p>
        <div class="item-foot">
          <span class="meta-inline">Ver detalhes →</span>
        </div>
      </article>`
      )
      .join('');

    grid.querySelectorAll('[data-open-skill]').forEach((card) => {
      card.addEventListener('click', () => {
        const sk = state.skills.find((x) => x.id === card.dataset.openSkill);
        if (!sk) return;
        state.activeSkillModal = sk;
        $('#smCat').textContent = `${sk.starred ? '★ Skill Principal · ' : ''}${sk.category}`;
        $('#smTitle').textContent = sk.title_pt || sk.name;
        $('#smDesc').textContent = sk.description;
        $('#smBody').textContent = sk.body || '';
        $('#skillModal').classList.remove('hidden');
      });
    });
  }

  $('#skillSearch').addEventListener('input', renderSkillsModule);
  document.querySelectorAll('[data-skill-view]').forEach((b) =>
    b.addEventListener('click', () => {
      document.querySelectorAll('[data-skill-view]').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      state.skillView = b.dataset.skillView;
      renderSkillsModule();
    })
  );

  // ---------- MODULE 3: MODELOS E ESTILOS (APENAS VÍDEOS REAIS EXTRAÍDOS) ----------
  function renderStylesModule() {
    const cats = [...new Set(state.styles.map((s) => s.category).filter(Boolean))];
    const pills = $('#styleKitPills');
    pills.innerHTML =
      `<button class="chip ${state.styleKit === '' ? 'active' : ''}" data-kit="">Todos <small>${state.styles.length}</small></button>` +
      cats
        .map((c) => {
          const cnt = state.styles.filter((s) => s.category === c).length;
          return `<button class="chip ${state.styleKit === c ? 'active' : ''}" data-kit="${esc(c)}">${esc(c)} <small>${cnt}</small></button>`;
        })
        .join('');

    pills.querySelectorAll('.chip').forEach((b) =>
      b.addEventListener('click', () => {
        state.styleKit = b.dataset.kit;
        renderStylesModule();
      })
    );

    const q = ($('#styleSearch').value || '').toLowerCase().trim();
    const list = state.styles.filter((s) => {
      if (state.styleKit && s.category !== state.styleKit) return false;
      if (q && !`${s.name} ${s.id} ${s.category} ${s.subcategory} ${s.description} ${(s.tags || []).join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });

    $('#stylesTotalCount').textContent = list.length;
    const grid = $('#stylesGrid');
    grid.className = 'cards-grid';
    grid.innerHTML = list
      .map((s) => {
        const pal = s.attributes?.palette || (s.id === 'spatial-3d-editorial-ui' ? ['#888379', '#A9A196', '#F9E4B8', '#F8F4EE'] : ['#0F1415', '#2A3131', '#E6A336', '#ECEBE9']);
        const coverVisual = s.preview_video
          ? `<video class="cover-vid" src="${esc(s.preview_video)}" muted loop playsinline preload="metadata" poster="${esc(s.preview_sheet || '')}"></video>`
          : window.renderStyleMiniCover ? window.renderStyleMiniCover(s) : '';
        return `
        <article class="item-card">
          <div class="style-cover" style="height:168px;" data-open-preview="${esc(s.id)}">
            ${coverVisual}
            <div class="palette-dots">${pal.slice(0, 4).map((c) => `<i style="background:${esc(c)}"></i>`).join('')}</div>
            <span class="preview-pill-hover">▶ Abrir Preview</span>
          </div>
          <div class="item-head">
            <span class="item-cat">${esc(s.category)}</span>
            <span class="meta-inline">${esc(s.attributes?.fps || 24)} fps · ${esc(s.attributes?.duration_sec || 10)}s</span>
          </div>
          <h3 class="item-title">${esc(s.name)}</h3>
          <p class="item-desc">${esc(s.description || '')}</p>
          <div class="item-foot">
            <button class="pill-btn" data-open-preview="${esc(s.id)}">Preview</button>
            <button class="pill-btn pill-primary" data-pick-style="${esc(s.id)}">Gerar Prompt →</button>
          </div>
        </article>`;
      })
      .join('');

    grid.querySelectorAll('.style-cover').forEach((cov) => {
      const vid = cov.querySelector('video.cover-vid');
      if (vid) {
        cov.addEventListener('mouseenter', () => vid.play().catch(() => {}));
        cov.addEventListener('mouseleave', () => { vid.pause(); vid.currentTime = 0; });
      }
    });
    grid.querySelectorAll('[data-open-preview]').forEach((el) => el.addEventListener('click', () => openStylePreview(el.dataset.openPreview)));
    grid.querySelectorAll('[data-pick-style]').forEach((btn) => btn.addEventListener('click', () => openPromptWithStyle(btn.dataset.pickStyle)));
  }

  $('#styleSearch').addEventListener('input', renderStylesModule);

  function openStylePreview(styleId) {
    const s = state.styles.find((x) => x.id === styleId);
    if (!s) return;
    state.activePreviewStyle = s;
    $('#spKit').textContent = `${s.category} › ${s.subcategory || ''}`;
    $('#spTitle').textContent = s.name;
    $('#spDesc').textContent = s.description || '';

    const pal = s.attributes?.palette || (s.id === 'spatial-3d-editorial-ui' ? ['#888379', '#A9A196', '#F9E4B8', '#F8F4EE'] : ['#0F1415', '#2A3131', '#E6A336', '#ECEBE9']);
    $('#spPalette').innerHTML = pal
      .map((hex) => `<button type="button" class="sp-swatch" data-hex="${esc(hex)}"><i style="background:${esc(hex)}"></i>${esc(hex)}</button>`)
      .join('');
    $('#spPalette').querySelectorAll('[data-hex]').forEach((b) =>
      b.addEventListener('click', () => {
        navigator.clipboard?.writeText(b.dataset.hex).catch(() => {});
        toast(`Cor ${b.dataset.hex} copiada!`);
      })
    );

    $('#spSpecs').innerHTML = [
      `${s.attributes?.fps || 24} FPS`,
      s.attributes?.aspect_ratio || '9:16',
      `${s.attributes?.duration_sec || 10} segundos`,
    ].map((x) => `<span class="count-pill">${esc(x)}</span>`).join('');

    const hasRef = Boolean(s.preview_video);
    $('#spModeTabs').classList.add('hidden');
    $('#spRefVideo').src = hasRef ? s.preview_video : '';
    setPreviewModalMode(hasRef ? 'ref' : 'live');

    if (!state.previewEngine && window.MotionPreviewEngine) {
      state.previewEngine = new window.MotionPreviewEngine($('#spLiveStage'), {
        onTimeUpdate: (t, dur) => {
          $('#spScrub').max = dur.toFixed(2);
          $('#spScrub').value = t.toFixed(2);
          $('#spTime').textContent = `${t.toFixed(1)}s / ${dur.toFixed(1)}s`;
        },
      });
    }
    state.previewEngine?.load(s);
    $('#spPlayBtn').textContent = '❚❚';
    $('#stylePreviewModal').classList.remove('hidden');
  }

  function setPreviewModalMode(mode) {
    document.querySelectorAll('[data-spmode]').forEach((b) => b.classList.toggle('active', b.dataset.spmode === mode));
    $('#spLiveStage').classList.toggle('hidden', mode !== 'live');
    $('#spTransport').classList.toggle('hidden', mode !== 'live');
    const vid = $('#spRefVideo');
    vid.classList.toggle('hidden', mode !== 'ref');
    if (mode === 'ref') {
      state.previewEngine?.setPlaying(false);
      vid.play().catch(() => {});
    } else {
      vid.pause();
      state.previewEngine?.setPlaying(true);
    }
  }

  document.querySelectorAll('[data-spmode]').forEach((b) => b.addEventListener('click', () => setPreviewModalMode(b.dataset.spmode)));
  $('#spPlayBtn').addEventListener('click', () => {
    if (!state.previewEngine) return;
    const next = !state.previewEngine.playing;
    state.previewEngine.setPlaying(next);
    $('#spPlayBtn').textContent = next ? '❚❚' : '▶';
  });
  $('#spScrub').addEventListener('input', (e) => state.previewEngine?.seek(parseFloat(e.target.value)));
  const closeStylePreview = () => {
    state.previewEngine?.setPlaying(false);
    $('#spRefVideo').pause();
    $('#stylePreviewModal').classList.add('hidden');
  };
  $('#closeStylePreview').addEventListener('click', closeStylePreview);
  $('#stylePreviewModal').addEventListener('click', (e) => { if (e.target.id === 'stylePreviewModal') closeStylePreview(); });
  $('#spUsePrompt').addEventListener('click', () => {
    const id = state.activePreviewStyle?.id;
    closeStylePreview();
    if (id) openPromptWithStyle(id);
  });

    // ---------- MODULE 4: GERADOR DE PROMPT (UPGRADE COMPLETO) ----------
  const PB_SECTIONS = [
    {
      id: 'brief', icon: '📝', title: 'Briefing', desc: 'O quê, para quem e com qual objetivo',
      fields: [
        { k: 'topic', label: 'Marca, produto ou assunto', type: 'text', ph: 'Ex: Incomtec — loja online de informática e T.I.', wide: true },
        { k: 'copy', label: 'O que deve aparecer e ser falado', type: 'area', ph: 'Ex: entrega em 30 minutos em Manaus, estoque real, atendimento rápido...', wide: true },
        { k: 'audience', label: 'Público-alvo', type: 'text', ph: 'Ex: gamers, empresas, estudantes' },
        { k: 'region', label: 'Região / praça', type: 'text', ph: 'Ex: Manaus – AM' },
        { k: 'goal', label: 'Objetivo do vídeo', type: 'select', opts: ['Vender / gerar conversão', 'Aumentar reconhecimento da marca', 'Lançar um produto', 'Educar / explicar', 'Institucional'] },
        { k: 'cta', label: 'Chamada para ação (final)', type: 'text', ph: 'Ex: Peça agora no site' },
        { k: 'glossary', label: 'Nomes e siglas com pronúncia correta', type: 'text', ph: 'Ex: Incomtec = In-com-tec; TI = T.I.; SSD = S.S.D.', wide: true },
      ],
    },
    {
      id: 'video', icon: '🎬', title: 'Formato e Tempo', desc: 'Duração, proporção, ritmo e gancho',
      fields: [
        { k: 'duration', label: 'Duração do vídeo', type: 'chips', opts: ['15s', '20s', '30s', '45s', '60s', '90s'], def: '30s', wide: true },
        { k: 'format', label: 'Proporção', type: 'select', opts: ['Vertical 9:16 (720x1280)', 'Vertical 9:16 Full HD (1080x1920)', 'Horizontal 16:9 (1920x1080)', 'Quadrado 1:1 (1080x1080)', 'Retrato 4:5 (1080x1350)'] },
        { k: 'platform', label: 'Onde vai ser publicado', type: 'select', opts: ['Reels, TikTok e Shorts', 'YouTube', 'Site / Landing page', 'Anúncio pago (Meta / Google)', 'Stories / WhatsApp'] },
        { k: 'fps', label: 'Quadros por segundo', type: 'select', opts: ['25 fps', '24 fps (cinema)', '30 fps'] },
        { k: 'pace', label: 'Ritmo dos cortes', type: 'chips', opts: ['Calmo', 'Dinâmico', 'Frenético'], def: 'Dinâmico' },
        { k: 'hook', label: 'Abertura (gancho dos 3 primeiros segundos)', type: 'select', opts: ['Pergunta direta ao espectador', 'Dado ou número impactante', 'Problema que o público sente', 'Prova visual do produto', 'Frase de efeito curta'] },
        { k: 'captions', label: 'Legendas na tela sincronizadas com a fala', type: 'toggle', def: true },
        { k: 'endcard', label: 'Terminar com cartela final (logo + chamada)', type: 'toggle', def: true },
      ],
    },
    {
      id: 'visual', icon: '🎨', title: 'Visual e Movimento', desc: 'Cores, tipografia, transições e imagens',
      fields: [
        { k: 'color', label: 'Cor principal', type: 'text', ph: 'Ex: Vermelho Rubi (#C8102E) ou manter original' },
        { k: 'color2', label: 'Cor de apoio', type: 'text', ph: 'Ex: Preto e creme' },
        { k: 'polarity', label: 'Fundo das cenas', type: 'select', opts: ['Seguir o modelo (alternar claro e escuro)', 'Só fundo claro', 'Só fundo escuro'] },
        { k: 'typo', label: 'Tipografia', type: 'select', opts: ['Seguir o modelo', 'Cinética pesada (impacto)', 'Editorial limpa', 'Técnica / monoespaçada'] },
        { k: 'motion', label: 'Intensidade do movimento', type: 'chips', opts: ['Sutil', 'Média', 'Alta'], def: 'Média' },
        { k: 'transitions', label: 'Transições preferidas', type: 'multi', opts: ['Corte seco', 'Whip pan', 'Zoom', 'Inversão de cor', 'Glitch', 'Deslize'], def: ['Corte seco', 'Whip pan'], wide: true },
        { k: 'imageTone', label: 'Tipo de imagem', type: 'select', opts: ['Foto realista de estúdio', 'Render 3D', 'Ilustração'] },
        { k: 'logo', label: 'Logo / identidade (caminho ou link)', type: 'text', ph: 'Opcional' },
        { k: 'archive', label: 'Buscar referências no Archive.org antes de gerar imagens', type: 'toggle', def: true },
        { k: 'cutout', label: 'Gerar imagens novas e recortar com fundo transparente', type: 'toggle', def: true },
      ],
    },
    {
      id: 'voice', icon: '🎙️', title: 'Narração', desc: 'Voz, velocidade, tom e pronúncia',
      fields: [
        { k: 'voice', label: 'Tipo da voz', type: 'select', opts: ['Thalita — natural e conversacional', 'Francisca — clara e editorial', 'Antonio — grave e comercial'] },
        { k: 'speed', label: 'Velocidade da narração', type: 'chips', opts: ['Calma (-6%)', 'Normal (0%)', 'Dinâmica (+6%)', 'Rápida (+12%)'], def: 'Dinâmica (+6%)' },
        { k: 'tone', label: 'Tom da fala', type: 'chips', opts: ['Confiante', 'Amigável', 'Urgente', 'Premium'], def: 'Confiante' },
        { k: 'script', label: 'Estilo do roteiro', type: 'select', opts: ['Conversa natural, frases curtas', 'Publicitário direto', 'Storytelling', 'Explicativo passo a passo'] },
        { k: 'voiceOn', label: 'Criar roteiro e gravar a narração', type: 'toggle', def: true },
        { k: 'pron', label: 'Aplicar regras de pronúncia (siglas com pontos, nomes em sílabas)', type: 'toggle', def: true },
      ],
    },
    {
      id: 'audio', icon: '🎧', title: 'Trilha e Efeitos Sonoros', desc: 'Música, SFX e mixagem',
      fields: [
        { k: 'bgm', label: 'Estilo da trilha', type: 'select', opts: ['Eletrônica tech / moderna', 'Corporativa / minimalista', 'Épica / impacto', 'Lo-fi / editorial', 'Sem trilha'] },
        { k: 'bgmEnergy', label: 'Energia da trilha', type: 'chips', opts: ['Baixa', 'Média', 'Alta'], def: 'Média' },
        { k: 'bgmVol', label: 'Volume da trilha sob a voz', type: 'chips', opts: ['Discreto', 'Equilibrado', 'Presente'], def: 'Equilibrado' },
        { k: 'sfx', label: 'Intensidade dos efeitos sonoros', type: 'chips', opts: ['Sutil', 'Equilibrada', 'Intensa'], def: 'Equilibrada' },
        { k: 'sfxTypes', label: 'Tipos de efeito', type: 'multi', opts: ['Whoosh', 'Click', 'Impacto', 'Riser', 'Ding', 'Digitação'], def: ['Whoosh', 'Click', 'Impacto'], wide: true },
        { k: 'source', label: 'Origem dos sons', type: 'select', opts: ['Reais (Archive.org / bancos livres) primeiro', 'Gerados por IA (TangoFlux / ACE-Step)', 'Sintetizados em FFmpeg'] },
        { k: 'lufs', label: 'Volume final', type: 'select', opts: ['-14 LUFS (redes sociais)', '-16 LUFS (YouTube)', '-23 LUFS (TV)'] },
        { k: 'duck', label: 'Trilha abaixa sozinha quando a voz fala (sidechain)', type: 'toggle', def: true },
      ],
    },
    {
      id: 'delivery', icon: '✅', title: 'Entrega e Qualidade', desc: 'Motor, revisão e extras',
      fields: [
        { k: 'engine', label: 'Motor de render', type: 'select', opts: ['HyperFrames (padrão)', 'Remotion', 'Motion Canvas', 'Revideo', 'FFmpeg'] },
        { k: 'variants', label: 'Variações de áudio para eu comparar', type: 'chips', opts: ['1', '2', '3'], def: '1' },
        { k: 'qa', label: 'Revisar quadro a quadro antes de entregar', type: 'toggle', def: true },
        { k: 'thumb', label: 'Gerar capa (thumbnail)', type: 'toggle', def: false },
        { k: 'srt', label: 'Exportar legenda .srt', type: 'toggle', def: false },
        { k: 'notes', label: 'Observações extras', type: 'area', ph: 'Qualquer detalhe que deva ser respeitado...', wide: true },
      ],
    },
  ];

  const pbVals = {};
  const pbSelectedPresets = new Set();
  let pbStyleId = null;

  function renderPresetsPanel() {
    const panel = $('#pbPresetsPanel');
    if (!panel || !window.STUDIO_PRESETS) return;
    const cats = ['Atrás de você', 'Movimento', 'Na tela', 'Visual'];
    panel.innerHTML = cats.map((cat) => {
      const items = window.STUDIO_PRESETS.filter((p) => p.category === cat);
      return `
        <div class="pb-preset-cat">
          <div class="pb-preset-cat-title">${esc(cat)} <span>(${items.length})</span></div>
          <div class="pb-preset-grid">
            ${items.map((p) => {
              const on = pbSelectedPresets.has(p.id);
              return `<button type="button" class="pb-preset-chip${on ? ' active' : ''}" data-preset="${esc(p.id)}" title="${esc(p.summary)}">
                <span class="pb-preset-thumb">${window.getPresetThumb ? window.getPresetThumb(p.id) : ''}</span>
                <span class="pb-preset-meta"><span class="pb-preset-num">${esc(p.num)}</span> <span class="pb-preset-name">${esc(p.name)}</span></span>
              </button>`;
            }).join('')}
          </div>
        </div>`;
    }).join('');
    const cnt = $('#pbPresetCount');
    if (cnt) cnt.textContent = `${pbSelectedPresets.size} selecionado${pbSelectedPresets.size === 1 ? '' : 's'}`;
  }

  function getPresetsPromptSection() {
    if (!pbSelectedPresets.size || !window.STUDIO_PRESETS) return [];
    const chosen = window.STUDIO_PRESETS.filter((p) => pbSelectedPresets.has(p.id));
    return [
      '',
      `## PRESETS DE EFEITOS SELECIONADOS (${chosen.length})`,
      'Aplique e combine os seguintes efeitos visuais/de movimento nas cenas apropriadas:',
      ...chosen.map((p) => `- **${p.name}** (${p.category}): ${p.promptBlock}`),
    ];
  }

  function pbDefaults() {
    PB_SECTIONS.forEach((s) => s.fields.forEach((f) => {
      if (f.def !== undefined) pbVals[f.k] = Array.isArray(f.def) ? [...f.def] : f.def;
      else if (f.type === 'multi') pbVals[f.k] = [];
      else if (f.type === 'toggle') pbVals[f.k] = false;
      else if (f.type === 'select') pbVals[f.k] = f.opts[0];
      else pbVals[f.k] = '';
    }));
  }

  function pbFieldHtml(f) {
    const v = pbVals[f.k];
    const wide = f.wide ? ' pb-wide' : '';
    if (f.type === 'text') return `<label class="field${wide}"><span>${esc(f.label)}</span><input class="text-input" data-k="${f.k}" value="${esc(v)}" placeholder="${esc(f.ph || '')}" /></label>`;
    if (f.type === 'area') return `<label class="field${wide}"><span>${esc(f.label)}</span><textarea class="text-area" rows="3" data-k="${f.k}" placeholder="${esc(f.ph || '')}">${esc(v)}</textarea></label>`;
    if (f.type === 'select') return `<label class="field${wide}"><span>${esc(f.label)}</span><select class="select-input" data-k="${f.k}">${f.opts.map((o) => `<option value="${esc(o)}"${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
    if (f.type === 'toggle') return `<label class="check-pill pb-wide"><input type="checkbox" data-k="${f.k}"${v ? ' checked' : ''} /> ${esc(f.label)}</label>`;
    const multi = f.type === 'multi';
    const chips = f.opts.map((o) => {
      const on = multi ? v.includes(o) : v === o;
      return `<button type="button" class="sel-chip${on ? ' active' : ''}" data-chip="${f.k}" data-val="${esc(o)}" data-multi="${multi ? 1 : 0}">${esc(o)}</button>`;
    }).join('');
    return `<div class="field${wide}"><span>${esc(f.label)}</span><div class="selectable-chips">${chips}</div></div>`;
  }

  function renderPromptForm() {
    $('#pbForm').innerHTML = PB_SECTIONS.map((s, i) => `
      <details class="panel-card pb-sec"${i < 3 ? ' open' : ''}>
        <summary><span class="pb-sec-icon">${s.icon}</span><span><strong>${esc(s.title)}</strong><small>${esc(s.desc)}</small></span></summary>
        <div class="pb-fields">${s.fields.map(pbFieldHtml).join('')}</div>
      </details>`).join('');
  }

  function renderStyleGallery() {
    $('#pbGallery').innerHTML = state.styles.map((s) => `
      <button type="button" class="pb-style-card${s.id === pbStyleId ? ' active' : ''}" data-pick-style="${esc(s.id)}">
        <div class="pb-style-thumb">
          ${s.preview_video ? `<video src="${esc(s.preview_video)}" muted loop playsinline preload="metadata"></video>` : '<div class="pb-no-video">sem vídeo</div>'}
          <span class="video-play-tag">▶ ver exemplo</span>
        </div>
        <div class="pb-style-name">${esc(s.name)}</div>
      </button>`).join('');
    $('#pbGallery').querySelectorAll('.pb-style-card').forEach((card) => {
      const vid = card.querySelector('video');
      if (vid) {
        card.addEventListener('mouseenter', () => vid.play().catch(() => {}));
        card.addEventListener('mouseleave', () => { vid.pause(); vid.currentTime = 0; });
      }
      card.addEventListener('click', () => selectPromptStyle(card.dataset.pickStyle));
    });
  }

  function selectPromptStyle(id) {
    pbStyleId = id;
    const s = state.styles.find((x) => x.id === id);
    document.querySelectorAll('.pb-style-card').forEach((c) => c.classList.toggle('active', c.dataset.pickStyle === id));
    const vid = $('#pbSelVideo');
    if (s?.preview_video) { if (vid.getAttribute('src') !== s.preview_video) vid.src = s.preview_video; vid.play().catch(() => {}); } else { vid.removeAttribute('src'); vid.load(); }
    $('#pbSelName').textContent = s?.name || '—';
    $('#pbSelMeta').textContent = [s?.category, s?.subcategory, s?.video_type].filter(Boolean).join(' · ');
    updatePromptOutput();
  }

  function openPromptWithStyle(styleId) {
    selectPromptStyle(styleId);
    navigate('prompt');
  }

  function initPromptBuilder() {
    if (!Object.keys(pbVals).length) pbDefaults();
    renderPromptForm();
    renderPresetsPanel();
    renderStyleGallery();
    if (!pbStyleId || !state.styles.some((s) => s.id === pbStyleId)) pbStyleId = state.styles[0]?.id || null;
    if (pbStyleId) selectPromptStyle(pbStyleId); else updatePromptOutput();
  }

  let pbMode = 'auto';

  function buildAutoPrompt(style) {
    const resumo = $('#pbAutoText').value.trim() || '[escreva aqui um resumo do que você quer no vídeo]';
    const delegate = [
      'Duração ideal e número de cenas',
      'Proporção e plataforma de publicação',
      'Ritmo dos cortes e gancho dos 3 primeiros segundos',
      'Paleta de cores (principal e de apoio) e fundo das cenas',
      'Tipografia, intensidade do movimento e transições',
      'Tipo de imagem e quais ativos gerar ou buscar',
      'Voz da narração, velocidade, tom e estilo do roteiro',
      'Estilo, energia e volume da trilha sonora',
      'Tipos e intensidade dos efeitos sonoros',
      'Chamada para ação final',
      'Motor de render e quantidade de variações de áudio',
    ];
    const skills = ['/motion-style-replicator', '/archive-org-visual-db', '/roto-cutout-compositor', '/video-script-architect', '/humanizer-copy', '/impeccable-visual-qa', '/design-system-extractor'];
    return [
      skills.join(' '),
      '',
      `# PEDIDO DE VÍDEO (MODO AUTOMÁTICO) — ${style.name || ''}`,
      `Crie um vídeo profissional em português do Brasil usando o modelo "${style.name || ''}" (${style.id || ''}). Eu só descrevi a ideia geral; você decide os detalhes técnicos e criativos com base no meu resumo.`,
      '',
      '## 1. RESUMO DO QUE EU QUERO',
      resumo,
      ...getPresetsPromptSection(),
      '',
      '## 2. DECISÕES QUE EU DELEGO A VOCÊ',
      'Para cada item abaixo, escolha a melhor opção para este tema, público e plataforma:',
      ...delegate.map((d) => `- ${d}`),
      '',
      '## 3. COMO PROCEDER',
      '1. Antes de produzir, mostre uma tabela curta com as suas escolhas (uma linha de justificativa por item) e siga em frente sem esperar aprovação, a menos que algo essencial falte.',
      '2. Registre as escolhas em projects/<id>/variables.json, mantendo tema e ativos fora do Style Pack.',
      '3. Busque referências no Archive.org primeiro; só gere imagens novas se faltar o ativo, com recortes de fundo transparente.',
      '4. Escreva um roteiro natural e narre de forma contínua, sem cara de IA.',
      '5. Aplique pronúncia correta: siglas com pontos (T.I., S.S.D.) e nomes próprios em sílabas quando o TTS errar.',
      '6. Use trilha e efeitos realistas (nunca senoides puras), com sidechain ducking e masterização adequada à plataforma.',
      '7. Renderize o MP4 com o motor escolhido e revise quadro a quadro antes de entregar.',
    ].join('\n');
  }

  function setPromptMode(mode) {
    pbMode = mode;
    document.querySelectorAll('.pb-mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
    $('#pbAuto').classList.toggle('hidden', mode !== 'auto');
    $('#pbForm').classList.toggle('hidden', mode !== 'manual');
    $('#pbPresetsWrap')?.classList.toggle('hidden', mode !== 'manual');
    $('#pbStep3Text').textContent = mode === 'auto' ? 'Descreva o que você quer' : 'Personalize o vídeo';
    updatePromptOutput();
  }

  function updatePromptOutput() {
    const V = pbVals;
    if (pbMode === 'auto') {
      const st = state.styles.find((s) => s.id === pbStyleId) || state.styles[0] || {};
      const txt = buildAutoPrompt(st);
      $('#pbOutput').value = txt;
      $('#pbCharCount').textContent = `${txt.length} letras`;
      $('#pbSkillRow').innerHTML = txt.split('\n')[0].split(' ').map((x) => `<span class="pb-skill-chip">${esc(x)}</span>`).join('');
      $('#pbSummary').innerHTML = '<span class="count-pill">Automático</span>';
      return;
    }
    const style = state.styles.find((s) => s.id === pbStyleId) || state.styles[0] || {};
    const sec = parseInt(V.duration, 10) || 30;
    const scenes = Math.max(4, Math.round(sec / 3.2));
    const words = Math.round(sec * 2.6);
    const L = (label, val) => (val && String(val).trim() ? `- ${label}: ${String(val).trim()}` : null);
    const yn = (b) => (b ? 'sim' : 'não');
    const list = (a) => (a && a.length ? a.join(', ') : '');
    const ph = (v, t) => (v && v.trim() ? v.trim() : t);

    const skills = ['/motion-style-replicator'];
    if (V.cutout || V.archive) skills.push('/archive-org-visual-db');
    if (V.cutout) skills.push('/roto-cutout-compositor');
    if (V.voiceOn) skills.push('/video-script-architect', '/humanizer-copy');
    if (V.qa) skills.push('/impeccable-visual-qa');
    skills.push('/design-system-extractor');
    const uniqueSkills = [...new Set(skills)];

    const out = [
      uniqueSkills.join(' '),
      ``,
      `# PEDIDO DE VÍDEO — ${style.name || ''}`,
      `Crie um vídeo profissional em português do Brasil usando o modelo "${style.name || ''}" (${style.id || ''}), seguindo exatamente as especificações abaixo. Use o Style Pack como base e mantenha tema, texto e ativos nas variáveis do projeto (nunca dentro do estilo).`,
      ``,
      `## 1. BRIEFING`,
      L('Marca / produto / assunto', ph(V.topic, '[escreva aqui o produto ou tema do vídeo]')),
      L('Mensagem principal (o que aparece e é falado)', ph(V.copy, '[escreva os pontos principais]')),
      L('Público-alvo', V.audience),
      L('Região', V.region),
      L('Objetivo', V.goal),
      L('Chamada para ação final', V.cta),
      ``,
      `## 2. FORMATO, TEMPO E RITMO`,
      L('Duração-alvo', `${sec}s (aprox. ${scenes} cenas e ${words} palavras narradas)`),
      L('Proporção', V.format),
      L('Plataforma', V.platform),
      L('Quadros por segundo', V.fps),
      L('Ritmo dos cortes', V.pace),
      L('Abertura (primeiros 3s)', V.hook),
      L('Legendas na tela', yn(V.captions)),
      L('Cartela final com logo e chamada', yn(V.endcard)),
      ``,
      `## 3. DIREÇÃO VISUAL`,
      L('Cor principal', V.color),
      L('Cor de apoio', V.color2),
      L('Fundo das cenas', V.polarity),
      L('Tipografia', V.typo),
      L('Intensidade do movimento', V.motion),
      L('Transições', list(V.transitions)),
      L('Tipo de imagem', V.imageTone),
      L('Logo / identidade', V.logo),
      V.archive ? `- Buscar primeiro imagens e referências no Archive.org (skill archive-org-visual-db); só gerar novas se não houver o ativo.` : null,
      V.cutout ? `- Gerar imagens novas para o tema e recortar com fundo transparente (RGBA limpo, sem halo verde).` : null,
      `- Respeitar a pilha de camadas Z: textos e ícones sempre acima de fundos e faixas decorativas.`,
      ``,
      V.voiceOn ? `## 4. NARRAÇÃO E ROTEIRO` : null,
      V.voiceOn ? L('Voz', V.voice) : null,
      V.voiceOn ? L('Velocidade', V.speed) : null,
      V.voiceOn ? L('Tom', V.tone) : null,
      V.voiceOn ? L('Estilo do roteiro', V.script) : null,
      V.voiceOn ? `- Narração contínua e natural (sem picotar frase por frase), sem cara de IA, frases curtas e respiração humana.` : null,
      V.voiceOn && V.pron ? `- Pronúncia: siglas com pontos (T.I., S.S.D., G.P.U.) e nomes próprios em sílabas quando o TTS errar.` : null,
      V.voiceOn ? L('Glossário de pronúncia', V.glossary) : null,
      V.voiceOn ? `- Sincronizar cada cena com a fala usando narration_timeline.json.` : null,
      V.voiceOn ? `` : null,
      `## 5. TRILHA, EFEITOS E MIXAGEM`,
      L('Estilo da trilha', V.bgm),
      V.bgm !== 'Sem trilha' ? L('Energia da trilha', V.bgmEnergy) : null,
      V.bgm !== 'Sem trilha' ? L('Volume da trilha sob a voz', V.bgmVol) : null,
      L('Intensidade dos efeitos sonoros', V.sfx),
      L('Tipos de efeito', list(V.sfxTypes)),
      L('Origem dos sons', V.source),
      V.duck ? `- Trilha com sidechain ducking: abaixa sozinha quando a voz entra.` : null,
      L('Volume final (masterização)', V.lufs),
      `- Efeitos realistas filtrados, nunca ondas senoidais puras; cada efeito alinhado ao frame da transição.`,
      ``,
      `## 6. ENTREGA E CONTROLE DE QUALIDADE`,
      L('Motor de render', V.engine),
      V.engine && V.engine.startsWith('HyperFrames') ? `- Renderizar com --low-memory-mode (máquina com 8 GB).` : null,
      L('Variações de áudio para comparar', V.variants),
      V.qa ? `- Revisar o MP4 quadro a quadro (camadas, margens, contraste, bordas dos recortes) e corrigir antes de entregar.` : null,
      V.thumb ? `- Gerar também uma capa (thumbnail).` : null,
      ...getPresetsPromptSection(),
      V.srt ? `- Exportar a legenda em .srt.` : null,
      L('Observações extras', V.notes),
      ``,
      `## 7. PASSO A PASSO ESPERADO`,
      `1. Ler styles/registry.json e carregar o Style Pack escolhido.`,
      `2. Criar projects/<id>/variables.json com todos os dados acima.`,
      V.archive ? `3. Buscar referências no Archive.org e preparar os ativos.` : `3. Preparar os ativos visuais.`,
      V.voiceOn ? `4. Escrever o roteiro, sintetizar a narração e montar trilha + efeitos.` : `4. Montar trilha e efeitos.`,
      `5. Compor a cena e renderizar o MP4.`,
      `6. ${V.qa ? 'Fazer a revisão quadro a quadro, corrigir e' : ''} entregar o caminho do arquivo final.`,
    ].filter((l) => l !== null);

    const txt = out.join('\n');
    $('#pbOutput').value = txt;
    $('#pbCharCount').textContent = `${txt.length} letras`;
    $('#pbSkillRow').innerHTML = uniqueSkills.map((x) => `<span class="pb-skill-chip">${esc(x)}</span>`).join('');
    $('#pbSummary').innerHTML = [`${sec}s`, V.format.split(' ')[0] + ' ' + (V.format.match(/\d+:\d+/) || [''])[0], V.pace, V.speed].filter(Boolean).map((x) => `<span class="count-pill">${esc(x)}</span>`).join('');
  }

  $('#pbForm').addEventListener('input', (e) => {
    const k = e.target.dataset?.k;
    if (!k) return;
    pbVals[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    updatePromptOutput();
  });

  $('#pbPresetsPanel')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-preset]');
    if (!btn) return;
    const id = btn.dataset.preset;
    if (pbSelectedPresets.has(id)) pbSelectedPresets.delete(id);
    else pbSelectedPresets.add(id);
    renderPresetsPanel();
    updatePromptOutput();
  });

  $('#pbForm').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-chip]');
    if (!chip) return;
    const k = chip.dataset.chip;
    const val = chip.dataset.val;
    if (chip.dataset.multi === '1') {
      const arr = pbVals[k];
      const i = arr.indexOf(val);
      if (i >= 0) arr.splice(i, 1); else arr.push(val);
      chip.classList.toggle('active', i < 0);
    } else {
      pbVals[k] = val;
      chip.parentElement.querySelectorAll('.sel-chip').forEach((c) => c.classList.toggle('active', c === chip));
    }
    updatePromptOutput();
  });

  document.querySelectorAll('.pb-mode-btn').forEach((b) => b.addEventListener('click', () => setPromptMode(b.dataset.mode)));
  $('#pbAutoText').addEventListener('input', updatePromptOutput);

  $('#pbReset').addEventListener('click', () => {
    pbDefaults();
    renderPromptForm();
    updatePromptOutput();
    toast('Campos restaurados.');
  });

  $('#btnCopyPrompt').addEventListener('click', async () => {
    await navigator.clipboard?.writeText($('#pbOutput').value).catch(() => {});
    toast('Prompt copiado! Agora é só colar aqui no chat.');
  });

  $('#btnDownloadPrompt').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([$('#pbOutput').value], { type: 'text/plain;charset=utf-8' }));
    a.download = `pedido_${pbStyleId || 'video'}.txt`;
    a.click();
  });

  // ---------- MODALS: + NOVO MODELO (URL ONLY), SKILL VIEWER, PLAYER ----------
  const openImport = () => {
    $('#impUrl').value = '';
    $('#impProgress').classList.add('hidden');
    $('#importModal').classList.remove('hidden');
    $('#impUrl').focus();
  };
  $('#btnOpenImport').addEventListener('click', openImport);
  $('#btnOpenImport2').addEventListener('click', openImport);
  $('#closeImportModal').addEventListener('click', () => $('#importModal').classList.add('hidden'));
  $('#importModal').addEventListener('click', (e) => { if (e.target.id === 'importModal') $('#importModal').classList.add('hidden'); });

  $('#importForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const prog = $('#impProgress');
    const btn = $('#btnRunImport');
    prog.classList.remove('hidden');
    prog.textContent = 'Baixando e analisando o vídeo frame a frame...';
    btn.disabled = true;
    try {
      const res = await api('/api/extract', { method: 'POST', body: JSON.stringify({ url: $('#impUrl').value.trim() }) });
      const poll = setInterval(async () => {
        const j = await api(`/api/jobs/${res.job.id}`);
        prog.textContent = j.progress || 'Processando...';
        if (j.status === 'done' || j.status === 'error') {
          clearInterval(poll);
          btn.disabled = false;
          if (j.status === 'done') {
            toast('Novo modelo extraído e salvo!');
            $('#importModal').classList.add('hidden');
            await loadAll();
            navigate('styles');
          } else {
            toast('Falha: ' + j.progress);
          }
        }
      }, 1500);
    } catch (err) {
      btn.disabled = false;
      prog.textContent = err.message;
    }
  });

  $('#closeSkillModal').addEventListener('click', () => $('#skillModal').classList.add('hidden'));
  $('#skillModal').addEventListener('click', (e) => { if (e.target.id === 'skillModal') $('#skillModal').classList.add('hidden'); });
  $('#smCopyActivate').addEventListener('click', () => {
    if (!state.activeSkillModal) return;
    navigator.clipboard?.writeText(`Use a skill \`${state.activeSkillModal.name}\` para esta tarefa.`).catch(() => {});
    toast(`Ativação de "${state.activeSkillModal.title_pt}" copiada!`);
  });
  $('#smUseInPrompt').addEventListener('click', () => {
    $('#skillModal').classList.add('hidden');
    navigate('prompt');
  });

  $('#closePlayer').addEventListener('click', () => { $('#modalVideo').pause(); $('#playerModal').classList.add('hidden'); });
  $('#playerModal').addEventListener('click', (e) => {
    if (e.target.id === 'playerModal') { $('#modalVideo').pause(); $('#playerModal').classList.add('hidden'); }
  });

  loadAll().catch((err) => toast('Erro ao carregar Studio: ' + err.message));
})();
