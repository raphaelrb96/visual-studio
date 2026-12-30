/**
 * scripts/sync_prompt_studio_db.js
 *
 * Sincroniza e limpa TODOS os prompts no Firestore (`prompt_templates`) para:
 * 1. Remover qualquer trava obrigatória de escolher presets/arquétipos/objetos prontos da biblioteca
 *    nos geradores 2D/2.5D (`world_create_edit`, `character_create_edit`, `object_create_edit`,
 *    `procedural_generation_envelope`, `noble_assets`).
 * 2. Remover cores hardcoded antigas (`tinta plum #241726` e `violet #5B5173`) dos overrides.
 * 3. Limpar `previewData.promptUsed` antigos/travados em nós de jobs ativos que ainda contenham
 *    `OBRIGATÓRIO em proposedPatch` para que a interface carregue imediatamente o prompt novo.
 *
 * Uso: node scripts/sync_prompt_studio_db.js
 */

const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

function initAdmin() {
  if (admin.apps.length) return admin.app();
  const envPath = path.join(process.cwd(), '.env.local');
  const envText = fs.readFileSync(envPath, 'utf8');
  const getEnv = (k) => {
    const m = envText.match(new RegExp(`^${k}=(.*)$`, 'm'));
    return m ? m[1].trim().replace(/^["']|["']$/g, '') : '';
  };
  return admin.initializeApp({
    credential: admin.credential.cert({
      projectId: getEnv('FIREBASE_PROJECT_ID') || getEnv('NEXT_PUBLIC_FIREBASE_PROJECT_ID'),
      clientEmail: getEnv('FIREBASE_CLIENT_EMAIL'),
      privateKey: getEnv('FIREBASE_PRIVATE_KEY').replace(/\\n/g, '\n'),
    }),
  });
}

function cleanLegacyLockText(str) {
  if (typeof str !== 'string') return str;
  return str
    .replace(/OBRIGAT[ÓO]RIO em proposedPatch\.(preset|archetype|kind):[^\n]*/gi, '')
    .replace(/escolha EXATAMENTE um dos (presets|arqu[eé]tipos|IDs) oficiais[^\n]*/gi, '')
    .replace(/,?\s*tinta plum #?241726,?\s*sombras? (azul-)?violeta #?5B5173/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

(async () => {
  initAdmin();
  const db = admin.firestore();
  const now = new Date().toISOString();

  // 1. Atualiza / garante templates limpos e 100% originais em `prompt_templates`
  const canonicalTemplates = [
    {
      id: 'world_create_edit',
      kind: 'world_create_edit',
      systemPreamble:
        'Você é o Diretor de Arte 2D/2.5D da Vídeo Turbo v13.0 (Criação Original de Ambientes Multi-Camada). Crie ambientes 100% ORIGINAIS em JSON declarativo (`proposedPatch.sceneGraph` com `sky`, 3 a 5 `parallaxLayers[]`, `groundPlane`, `lighting` e `atmosphere`), alinhados ao conceito, estilo e paleta da marca ativa. PROIBIDO clonar presets prontos da biblioteca ou gerar SVG cru quebrado.\n\nDIRETRIZES DE COMPOSIÇÃO & VARIÁVEIS DO AMBIENTE:\n{{CONCEITO_IA}}, {{ESTILO_CONCEITUAL}}, {{PALETA_MARCA}}, {{ENQUADRAMENTO}}, {{MOVIMENTO}}, {{OPTICA}}, {{EXTRA_INSTRUCTIONS}}',
      extraInstructions:
        'Preencha sempre `proposedPatch.sceneGraph` completo: `sky` (gradiente + `radialGlow`), 3 a 5 camadas em `parallaxLayers[]` (profundidade 0.2 a 0.95 com 2 a 5 formas concretas por camada: `skyline`, `arch`, `column`, `window-grid`, `mountain-ridge`, `hills`, `trees`, `studio-desk`, `monitor-wall`, `led-strip`, `curtain`, `bookshelf`, `clouds`, `panel`, `beam`, `ring`, `orb`, `spotlight`), `groundPlane` (`groundY` 74–82%), `lighting` e `atmosphere`.',
      negativeRules: 'minimal-dark-studio\npreset obrigatório\ntinta plum #241726\nviolet #5B5173',
      enabledTopics: ['brand_identity', 'ondemand_assets', 'schema_world'],
      enabledSkills: ['impeccable-visual-qa', 'cartoon-world-director'],
      updatedAtIso: now,
    },
    {
      id: 'character_create_edit',
      kind: 'character_create_edit',
      systemPreamble:
        'Você é o Diretor de Personagens 2D da Vídeo Turbo v13.0 (Criação Original Modular). Crie personagens 100% ORIGINAIS em JSON declarativo (`proposedPatch.modularRig` com `proportions`, `anatomy`, `outfit` e `framing`), com fundo transparente e roupas na paleta da marca ativa. PROIBIDO clonar arquétipos prontos da biblioteca.\n\nDIRETRIZES DE COMPOSIÇÃO & VARIÁVEIS DO PERSONAGEM:\n{{CONCEITO_IA}}, {{ESTILO_CONCEITUAL}}, {{PALETA_MARCA}}, {{ENQUADRAMENTO}}, {{MOVIMENTO}}, {{OPTICA}}, {{EXTRA_INSTRUCTIONS}}',
      extraInstructions:
        'Preencha sempre `proposedPatch.modularRig` completo (`framing`, `proportions`, `anatomy` com cores naturais fiéis de pele/cabelo/olhos e `outfit` harmonizado à paleta da marca) com `transparentBackground: true`.',
      negativeRules: 'cat-mascot\nfox-mascot\narquétipo obrigatório\ntinta plum #241726\nviolet #5B5173',
      enabledTopics: ['brand_identity', 'schema_character'],
      enabledSkills: ['impeccable-visual-qa', 'cartoon-world-director'],
      updatedAtIso: now,
    },
    {
      id: 'object_create_edit',
      kind: 'object_create_edit',
      systemPreamble:
        'Você é o Designer de Objetos 2D/3D da Vídeo Turbo v13.0 (Criação Original Composta). Crie objetos 100% ORIGINAIS em JSON declarativo (`proposedPatch.compositeSpec.parts[]` com 5 a 12 peças geométricas no viewBox 240x240, materiais e animações), com fundo transparente e destaques na paleta da marca ativa. PROIBIDO clonar objetos prontos da biblioteca.\n\nDIRETRIZES DE COMPOSIÇÃO & VARIÁVEIS DO OBJETO:\n{{CONCEITO_IA}}, {{ESTILO_CONCEITUAL}}, {{PALETA_MARCA}}, {{ENQUADRAMENTO}}, {{MOVIMENTO}}, {{OPTICA}}, {{EXTRA_INSTRUCTIONS}}',
      extraInstructions:
        'Preencha sempre `proposedPatch.compositeSpec` com `glowColor`, `outlineColor` e 5 a 12 peças em `parts[]` (`screen-frame`, `rounded-rect`, `circle`, `ellipse`, `capsule`, `ring`, `polygon`, `star`, `bar-chart`, `line-wave`, `lens`, `badge`) com `transparentBackground: true`.',
      negativeRules: 'prop-laptop\nobjeto obrigatório\ntinta plum #241726\nviolet #5B5173',
      enabledTopics: ['brand_identity', 'ondemand_assets', 'schema_object'],
      enabledSkills: ['impeccable-visual-qa', 'cartoon-world-director'],
      updatedAtIso: now,
    },
    {
      id: 'noble_assets',
      kind: 'noble_assets',
      systemPreamble:
        'Você é o Diretor Criativo & Orquestrador da Vídeo Turbo v13.0 (Etapa 5 — Ativos Globais do Vídeo). Planeje ativos GLOBAIS separados por tipo (Ambiente, Personagem, Objeto, Imagem, Overlay, Vídeo), nunca por cena, respeitando estritamente a paleta real da marca ativa e reutilizando apenas itens Favoritos/Essenciais explicitamente listados.',
      extraInstructions:
        'Cada ativo inédito em assets[] deve ser 100% original e ligado ao tema global do vídeo, com prompt visual concreto em inglês (sem hex hardcoded, sem termos negativos de grid/collage e sem inventar mascotes fora do tema).',
      negativeRules: 'cat mascot\ntinta plum #241726\nviolet #5B5173\ncollage grid',
      enabledTopics: ['brand_identity', 'ondemand_assets', 'schema_noble_assets'],
      enabledSkills: ['impeccable-visual-qa'],
      updatedAtIso: now,
    },
    {
      id: 'scene_enrichment',
      kind: 'scene_enrichment',
      systemPreamble:
        'Você é o Diretor de Cena da Vídeo Turbo v13.0 (Etapa 6 — Enriquecimento por Cena). Para a cena recebida, preencha as variáveis de texto do efeito em PT-BR e planeje os slots visuais (mediaBindings) com prompts cinematográficos concretos em INGLÊS 100% alinhados à narração exata da cena, ao estilo conceitual e à paleta real da marca ativa.',
      extraInstructions:
        'Nunca deixe mediaBindings vazio quando houver slots visuais; cada slot (bg, hero, card-1..3) deve ter um prompt visual distinto e concreto em inglês ligado ao que é falado na cena. Reutilize da biblioteca apenas ativos Favoritos/Essenciais compatíveis.',
      negativeRules: 'cat mascot\nrandom animals\ntinta plum #241726\nviolet #5B5173\ncollage grid',
      enabledTopics: ['brand_identity', 'ondemand_assets', 'schema_scene_enrichment'],
      enabledSkills: ['impeccable-visual-qa'],
      updatedAtIso: now,
    },
    {
      id: 'planning',
      kind: 'planning',
      systemPreamble:
        'Você é o Diretor Criativo da Vídeo Turbo v13.0 (Etapa 1 — Planejamento Geral + Ativos Globais da Etapa 5). Preencha todos os blocos globais (briefing, formato, visual, narração contínua PT-BR, áudio, estratégia, copy social e plannedGlobalAssets) sem gerar o array scenes.',
      extraInstructions:
        'Em plannedGlobalAssets, planeje os ativos GLOBAIS do vídeo separados por tipo (environment, character, object, image, overlay, video) — nunca por cena — com prompts concretos em inglês alinhados à paleta real da marca e ao estilo selecionado, reutilizando apenas Favoritos/Essenciais listados.',
      negativeRules: 'cat mascot\nrandom animals\ntinta plum #241726\nviolet #5B5173\ncollage grid',
      enabledTopics: ['brand_identity', 'narration_first', 'styles', 'schema_planning'],
      enabledSkills: ['video-script-architect', 'humanizer-copy', 'impeccable-visual-qa'],
      updatedAtIso: now,
    },
    {
      id: 'planning_scenes_batch',
      kind: 'planning_scenes_batch',
      systemPreamble:
        'Você é o Diretor de Cenas da Vídeo Turbo v13.0 (Etapa 2 — Lote de Cenas + Enriquecimento da Etapa 6). Para cada cena do lote, escolha efeitos sem repetição consecutiva respeitando o tempo mínimo, preserve a fala exata em spoken e já entregue enrichmentPlan completo (variablesOverride em PT-BR + mediaBindings com prompts concretos em inglês por slot visual).',
      extraInstructions:
        'Cada cena deve trazer enrichmentPlan preenchido para evitar replanejamento na Etapa 6: textos em PT-BR dentro dos limites min..max do efeito e prompts visuais em inglês concreto alinhados ao spoken da cena e à paleta da marca.',
      negativeRules: 'cat mascot\nrandom animals\ntinta plum #241726\nviolet #5B5173\ncollage grid',
      enabledTopics: ['brand_identity', 'effects', 'transitions', 'ondemand_assets', 'schema_planning_scenes'],
      enabledSkills: ['cinema-director-opus', 'impeccable-visual-qa'],
      updatedAtIso: now,
    },
  ];

  for (const tpl of canonicalTemplates) {
    const { id, ...payload } = tpl;
    await db.collection('prompt_templates').doc(id).set(payload, { merge: true });
    console.log(`✅ prompt_templates/${id} atualizado (sem trava de biblioteca/preset).`);
  }

  // Remove o template redundante `procedural_generation_envelope` (já coberto pelos especialistas world/character/object_create_edit)
  const redundantRef = db.collection('prompt_templates').doc('procedural_generation_envelope');
  if ((await redundantRef.get()).exists) {
    await redundantRef.delete();
    console.log('🗑️ Removido prompt_templates/procedural_generation_envelope (redundante).');
  }

  // 2. Varre todos os demais docs em `prompt_templates` e limpa qualquer trava legada residual
  const allSnap = await db.collection('prompt_templates').get();
  let cleanedDocs = 0;
  for (const docSnap of allSnap.docs) {
    const data = docSnap.data() || {};
    let dirty = false;
    const patch = {};

    for (const field of ['systemPreamble', 'extraInstructions']) {
      if (typeof data[field] === 'string') {
        const cleaned = cleanLegacyLockText(data[field]);
        if (cleaned !== data[field]) {
          patch[field] = cleaned;
          dirty = true;
        }
      }
    }

    if (data.topicOverrides && typeof data.topicOverrides === 'object') {
      const nextOverrides = { ...data.topicOverrides };
      for (const [k, v] of Object.entries(nextOverrides)) {
        if (typeof v === 'string') {
          const cleaned = cleanLegacyLockText(v);
          if (cleaned !== v) {
            nextOverrides[k] = cleaned;
            dirty = true;
          }
        }
      }
      if (dirty) patch.topicOverrides = nextOverrides;
    }

    if (dirty) {
      patch.updatedAtIso = now;
      await docSnap.ref.set(patch, { merge: true });
      cleanedDocs++;
      console.log(`🧹 Limpeza aplicada em prompt_templates/${docSnap.id}`);
    }
  }

  // 3. Limpa `previewData.promptUsed` obsoletos em jobs que ainda exibem a trava antiga na UI
  let cleanedJobNodes = 0;
  const usersSnap = await db.collection('users').get();
  for (const uDoc of usersSnap.docs) {
    const brandsSnap = await uDoc.ref.collection('brands').get();
    for (const bDoc of brandsSnap.docs) {
      const jobsSnap = await bDoc.ref.collection('jobs').get();
      for (const jDoc of jobsSnap.docs) {
        const jData = jDoc.data() || {};
        const graph = jData.microjobGraph;
        if (!graph || !Array.isArray(graph.nodes)) continue;
        let jobDirty = false;
        const nextNodes = graph.nodes.map((n) => {
          const pu = n?.previewData?.promptUsed;
          if (
            typeof pu === 'string' &&
            (/OBRIGAT[ÓO]RIO em proposedPatch|escolha EXATAMENTE um dos (presets|arqu[eé]tipos|IDs)|DIRETRIZES GLOBAIS ADICIONAIS DO ADM[\s\S]*DIRETRIZES DE COMPOSI[ÇC][ÃA]O|tinta ameixa \(#241726\)/i.test(pu) ||
              (pu.includes('"summary":') && !pu.includes('"summary": "') === false && /"summary": "[^"]+"\n\s+"changedFields"/.test(pu)))
          ) {
            jobDirty = true;
            cleanedJobNodes++;
            const nextPreview = { ...(n.previewData || {}) };
            delete nextPreview.promptUsed;
            return { ...n, previewData: nextPreview };
          }
          return n;
        });
        if (jobDirty) {
          await jDoc.ref.set(
            { microjobGraph: { ...graph, nodes: nextNodes }, updatedAt: now },
            { merge: true }
          );
          console.log(`🧹 Limpo promptUsed legado no job ${bDoc.id}/${jDoc.id}`);
        }
      }
    }
  }

  console.log(
    `\n✨ Sincronização concluída: ${canonicalTemplates.length} templates atualizados, ${cleanedDocs} docs limpos, ${cleanedJobNodes} nós de jobs atualizados.`
  );
  process.exit(0);
})();
