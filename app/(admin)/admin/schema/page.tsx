'use client';

import React, { useMemo, useState } from 'react';
import { Braces, Check, Copy, Database, Search } from 'lucide-react';

interface SchemaField {
  name: string;
  type: string;
  required: boolean;
  description: string;
}

interface SchemaDoc {
  id: string;
  collection: string;
  tsInterface: string;
  sourceFile: string;
  domain: 'Catálogo 2D/2.5D' | 'IA & Prompts' | 'Financeiro & Ledger' | 'Usuários & Plataforma';
  description: string;
  fields: SchemaField[];
}

const DATA_SCHEMAS: SchemaDoc[] = [
  {
    id: 'video_models',
    collection: 'video_models/{id}',
    tsInterface: 'VideoModel',
    sourceFile: 'lib/video-models.ts',
    domain: 'Catálogo 2D/2.5D',
    description: 'Modelos compostos de vídeo com cenas, narração na nuvem, SFX e previewTopic.',
    fields: [
      { name: 'id', type: 'string', required: true, description: 'Identificador único do modelo' },
      { name: 'name', type: 'string', required: true, description: 'Nome de exibição do modelo' },
      { name: 'previewTopic', type: 'string', required: true, description: 'Sempre "Geração de Vídeos com IA"' },
      { name: 'scenes', type: 'VideoModelScene[]', required: true, description: 'Lista ordenada de cenas com narrationAudioUrl e durationSec' },
      { name: 'isActive', type: 'boolean', required: true, description: 'Define visibilidade global na plataforma' },
    ],
  },
  {
    id: 'effects',
    collection: 'effects/{id}',
    tsInterface: 'StudioEffect',
    sourceFile: 'lib/effects/types.ts',
    domain: 'Catálogo 2D/2.5D',
    description: 'Efeitos visuais atômicos no palco 360×640 com [data-media-slot] e SFX sincronizado.',
    fields: [
      { name: 'id', type: 'string', required: true, description: 'ID do efeito' },
      { name: 'name', type: 'string', required: true, description: 'Nome do efeito' },
      { name: 'category', type: 'string', required: true, description: 'Categoria visual do efeito' },
      { name: 'sfxUrl', type: 'string?', required: false, description: 'URL do SFX sincronizado na timeline' },
      { name: 'isActive', type: 'boolean', required: true, description: 'Status ativo/inativo' },
    ],
  },
  {
    id: 'procedural_worlds',
    collection: 'procedural_worlds/{id}',
    tsInterface: 'ProceduralWorld',
    sourceFile: 'lib/procedural-world/environments.ts',
    domain: 'Catálogo 2D/2.5D',
    description: 'Ambientes 2D/2.5D com Pipeline Cinematográfico de 8 Camadas e SceneLightContext.',
    fields: [
      { name: 'id', type: 'string', required: true, description: 'ID do ambiente' },
      { name: 'name', type: 'string', required: true, description: 'Nome do palco/ambiente' },
      { name: 'pipeline', type: 'EnvironmentRenderPipeline', required: true, description: 'Configuração das 8 camadas (model, base, texture, shading, lighting, fog, rain, post)' },
      { name: 'groundPlane', type: '{ groundY: number }', required: false, description: 'Plano de chão calibrado para ancoragem de avatar' },
    ],
  },
  {
    id: 'procedural_characters',
    collection: 'procedural_characters/{id}',
    tsInterface: 'ProceduralCharacter',
    sourceFile: 'lib/procedural-world/characters.ts',
    domain: 'Catálogo 2D/2.5D',
    description: 'Personagens 2D com contorno plum #241726, piscada em 4 estágios e walk bounce.',
    fields: [
      { name: 'id', type: 'string', required: true, description: 'ID do personagem' },
      { name: 'name', type: 'string', required: true, description: 'Nome do personagem' },
      { name: 'palette', type: 'Record<string, string>', required: true, description: 'Cores naturais preservadas (Dual-Color)' },
    ],
  },
  {
    id: 'procedural_objects',
    collection: 'procedural_objects/{id}',
    tsInterface: 'ProceduralObject',
    sourceFile: 'lib/procedural-world/objects.ts',
    domain: 'Catálogo 2D/2.5D',
    description: 'Objetos 2D modulares que herdam a paleta da marca e luz da cena.',
    fields: [
      { name: 'id', type: 'string', required: true, description: 'ID do objeto' },
      { name: 'name', type: 'string', required: true, description: 'Nome do objeto' },
      { name: 'category', type: 'string', required: true, description: 'Categoria do objeto' },
    ],
  },
  {
    id: 'styles',
    collection: 'styles/{id}',
    tsInterface: 'VisualStyle',
    sourceFile: 'lib/studio-2d/style-shader-2d.ts',
    domain: 'Catálogo 2D/2.5D',
    description: '33 Temas & Estilos estruturais (geometria, contorno, materiais, tipografia e FPS).',
    fields: [
      { name: 'id', type: 'string', required: true, description: 'ID do estilo' },
      { name: 'name', type: 'string', required: true, description: 'Nome do estilo' },
      { name: 'shaderMode', type: 'string', required: true, description: 'Um dos 18 modos estruturais 2D' },
      { name: 'fontFamily', type: 'string', required: false, description: 'Google Font dinâmica associada' },
    ],
  },
  {
    id: 'animated_texts',
    collection: 'animated_texts/{id}',
    tsInterface: 'AnimatedTextPreset',
    sourceFile: 'lib/animated-texts.ts',
    domain: 'Catálogo 2D/2.5D',
    description: 'Textos animados e 10 temas de legenda sincronizados com a narração.',
    fields: [
      { name: 'id', type: 'string', required: true, description: 'ID do preset de texto' },
      { name: 'name', type: 'string', required: true, description: 'Nome do preset' },
      { name: 'animationType', type: 'string', required: true, description: 'Tipo de animação cinética' },
    ],
  },
  {
    id: 'global_audio_assets',
    collection: 'global_audio_assets/{id}',
    tsInterface: 'GlobalAudioAsset',
    sourceFile: 'lib/server/model-narration-cloud.ts',
    domain: 'Catálogo 2D/2.5D',
    description: 'Narrações TTS em nuvem, trilhas sonoras e SFX globais no Firebase Storage.',
    fields: [
      { name: 'id', type: 'string', required: true, description: 'ID do asset de áudio' },
      { name: 'audioUrl', type: 'string', required: true, description: 'URL de streaming / Storage' },
      { name: 'durationSec', type: 'number', required: true, description: 'Duração real em segundos' },
    ],
  },
  {
    id: 'prompt_templates',
    collection: 'platform_config/universal_prompts',
    tsInterface: 'PromptTemplateOverride',
    sourceFile: 'lib/prompts/universal-prompt-engine.ts',
    domain: 'IA & Prompts',
    description: 'Overrides globais do Prompt Studio (tópicos ativos, textos customizados e variáveis {{CLOUD_*}}).',
    fields: [
      { name: 'kind', type: 'UniversalPromptKind', required: true, description: 'planning | worker_job | effect | model | ...' },
      { name: 'enabledTopics', type: 'string[]', required: true, description: 'Lista de IDs dos tópicos ativos' },
      { name: 'topicOverrides', type: 'Record<string, string>', required: false, description: 'Conteúdo customizado por tópico' },
      { name: 'systemPreamble', type: 'string?', required: false, description: 'Instrução de sistema no topo do prompt' },
    ],
  },
  {
    id: 'aiUsageLogs',
    collection: 'aiUsageLogs/{logId}',
    tsInterface: 'AiUsageLog',
    sourceFile: 'types/ai/index.ts',
    domain: 'IA & Prompts',
    description: 'Telemetria completa de chamadas de IA (sucesso/erro, tokens, latência, custo USD/BRL).',
    fields: [
      { name: 'provider', type: 'AiProvider', required: true, description: 'gemini | openai | anthropic' },
      { name: 'model', type: 'string', required: true, description: 'ID técnico do modelo' },
      { name: 'status', type: "'success' | 'error'", required: true, description: 'Resultado da chamada' },
      { name: 'tokens', type: 'AiTokenUsage', required: true, description: 'input, output, thinking, cached, total' },
      { name: 'gpu', type: 'AiGpuUsage?', required: false, description: 'gpuModel (nvidia-l4), gpuSeconds e workerStage' },
      { name: 'costUsd', type: 'number', required: true, description: 'Custo calculado em USD (Tokens + GPU)' },
      { name: 'costBrl', type: 'number', required: true, description: 'Custo convertido em BRL' },
    ],
  },
  {
    id: 'aiPricingCatalog',
    collection: 'aiPricingCatalog/{modelId}',
    tsInterface: 'AiModelPricing',
    sourceFile: 'types/ai/index.ts',
    domain: 'IA & Prompts',
    description: 'Catálogo dinâmico de modelos de IA, limites (RPM/TPM) e tarifas em USD.',
    fields: [
      { name: 'id', type: 'string', required: true, description: 'Padrão "<provider>:<model>"' },
      { name: 'provider', type: 'AiProvider', required: true, description: 'Provedor do modelo' },
      { name: 'pricing', type: 'object', required: true, description: 'Tarifas por 1M tokens, imagem ou segundo de vídeo' },
      { name: 'isActive', type: 'boolean', required: true, description: 'Disponível para seleção' },
    ],
  },
  {
    id: 'data_ledger',
    collection: 'data_ledger/{entryId}',
    tsInterface: 'LedgerEntry',
    sourceFile: 'types/ledger/index.ts',
    domain: 'Financeiro & Ledger',
    description: 'Livro-razão imutável (append-only) para auditoria pública e privada de mutações.',
    fields: [
      { name: 'scope', type: "'public' | 'user'", required: true, description: 'Escopo de visibilidade' },
      { name: 'ownerId', type: 'string | null', required: true, description: 'UID do dono quando scope === "user"' },
      { name: 'entityType', type: 'string', required: true, description: 'Tipo da entidade afetada' },
      { name: 'action', type: 'LedgerAction', required: true, description: 'create | update | delete | credit | debit | ...' },
      { name: 'idempotencyKey', type: 'string', required: true, description: 'Chave única anti-duplicidade' },
    ],
  },
  {
    id: 'cashEntries',
    collection: 'cashEntries/{entryId}',
    tsInterface: 'CashEntry',
    sourceFile: 'types/finance/index.ts',
    domain: 'Financeiro & Ledger',
    description: 'Lançamentos manuais do Controle de Caixa (entradas e saídas em regime de caixa real).',
    fields: [
      { name: 'direction', type: "'inflow' | 'outflow'", required: true, description: 'Entrada (+ Caixa) ou Saída (- Caixa)' },
      { name: 'amount', type: 'number', required: true, description: 'Valor positivo em BRL' },
      { name: 'category', type: 'CashEntryCategory', required: true, description: 'Categoria contábil' },
      { name: 'status', type: "'paid' | 'pending'", required: true, description: 'Liquidado ou pendente' },
    ],
  },
  {
    id: 'users',
    collection: 'users/{uid}',
    tsInterface: 'UserProfile',
    sourceFile: 'types/user/index.ts',
    domain: 'Usuários & Plataforma',
    description: 'Perfil de usuário, papel RBAC (superadmin, ops, curator, etc.) e subcoleções (brands, jobs, videos).',
    fields: [
      { name: 'uid', type: 'string', required: true, description: 'Firebase Auth UID' },
      { name: 'email', type: 'string', required: true, description: 'E-mail principal' },
      { name: 'role', type: 'string', required: true, description: 'Papel de acesso na plataforma' },
      { name: 'isActive', type: 'boolean', required: true, description: 'Conta ativa/suspensa' },
    ],
  },
  {
    id: 'api_keys',
    collection: 'api_keys/{keyId}',
    tsInterface: 'ApiKeyRecord',
    sourceFile: 'lib/server/public-api-auth.ts',
    domain: 'Usuários & Plataforma',
    description: 'Chaves de API externa/interna (vt_live_...) armazenadas exclusivamente como hash SHA-256.',
    fields: [
      { name: 'ownerUid', type: 'string', required: true, description: 'UID do dono da chave (isolamento multi-tenant)' },
      { name: 'label', type: 'string', required: true, description: 'Nome amigável da integração' },
      { name: 'keyHash', type: 'string', required: true, description: 'Hash SHA-256 da chave (nunca texto puro)' },
      { name: 'prefix', type: 'string', required: true, description: 'Prefixo mascarado para exibição' },
      { name: 'tier', type: "'internal' | 'pro' | 'enterprise'", required: true, description: 'Nível de acesso e cotas' },
      { name: 'isActive', type: 'boolean', required: true, description: 'Ativa ou revogada' },
    ],
  },
  {
    id: 'user_secrets_byok',
    collection: 'users/{uid}/secrets/integrations',
    tsInterface: 'UserByokSecrets',
    sourceFile: 'app/api/user/byok/route.ts',
    domain: 'Usuários & Plataforma',
    description: 'Chave Gemini API própria do usuário (BYOK) isolada por tenant.',
    fields: [
      { name: 'geminiApiKey', type: 'string', required: false, description: 'Chave Gemini do usuário para perfil gemini_byok' },
      { name: 'updatedAt', type: 'Timestamp', required: true, description: 'Data da última atualização' },
    ],
  },
];

export default function AdminSchemaPage() {
  const [search, setSearch] = useState('');
  const [selectedDomain, setSelectedDomain] = useState<string>('Todos');
  const [selectedId, setSelectedId] = useState<string>(DATA_SCHEMAS[0].id);
  const [copied, setCopied] = useState(false);

  const domains = ['Todos', 'Catálogo 2D/2.5D', 'IA & Prompts', 'Financeiro & Ledger', 'Usuários & Plataforma'];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return DATA_SCHEMAS.filter((doc) => {
      const matchDomain = selectedDomain === 'Todos' || doc.domain === selectedDomain;
      if (!matchDomain) return false;
      if (!q) return true;
      return (
        doc.collection.toLowerCase().includes(q) ||
        doc.tsInterface.toLowerCase().includes(q) ||
        doc.description.toLowerCase().includes(q) ||
        doc.fields.some((f) => f.name.toLowerCase().includes(q))
      );
    });
  }, [search, selectedDomain]);

  const activeDoc = filtered.find((d) => d.id === selectedId) || filtered[0] || null;

  const copyTsSnippet = () => {
    if (!activeDoc) return;
    const lines = [
      `// Collection: ${activeDoc.collection}`,
      `// Source: ${activeDoc.sourceFile}`,
      `export interface ${activeDoc.tsInterface} {`,
      ...activeDoc.fields.map((f) => `  ${f.name}${f.required ? '' : '?'}: ${f.type}; // ${f.description}`),
      `}`,
    ];
    navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="glass-panel rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border border-zinc-800/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center shrink-0">
            <Database className="w-5 h-5 text-gold-400" />
          </div>
          <div>
            <h1 className="text-lg font-black text-white tracking-tight">Estrutura de Dados (Data Schema)</h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Catálogo oficial de coleções do Firestore e contratos TypeScript da plataforma.
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar coleção, tipo ou campo..."
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-gold-500/50"
          />
        </div>
      </div>

      {/* Domain Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {domains.map((dom) => (
          <button
            key={dom}
            onClick={() => setSelectedDomain(dom)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
              selectedDomain === dom
                ? 'bg-gold-500 text-black border-gold-400'
                : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-white'
            }`}
          >
            {dom}
          </button>
        ))}
      </div>

      {/* 2-Column Schema Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-5 items-start">
        <div className="glass-panel rounded-2xl p-3 space-y-1.5 border border-zinc-800/80 max-h-[68vh] overflow-y-auto">
          {filtered.map((doc) => {
            const active = activeDoc?.id === doc.id;
            return (
              <button
                key={doc.id}
                onClick={() => setSelectedId(doc.id)}
                className={`w-full text-left p-3 rounded-xl border transition-all ${
                  active
                    ? 'bg-gold-500/15 border-gold-500/40 text-white'
                    : 'bg-zinc-950/40 border-transparent hover:bg-zinc-900/70 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold font-mono truncate">{doc.tsInterface}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800 shrink-0">
                    {doc.fields.length} campos
                  </span>
                </div>
                <p className="text-[10px] font-mono text-gold-400/80 truncate mt-0.5">{doc.collection}</p>
              </button>
            );
          })}
        </div>

        {activeDoc && (
          <div className="glass-panel rounded-2xl p-5 space-y-4 border border-zinc-800/80">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-zinc-800/80 pb-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Braces className="w-4 h-4 text-gold-400" />
                  <h2 className="text-base font-black text-white font-mono">{activeDoc.tsInterface}</h2>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gold-500/15 text-gold-300 border border-gold-500/30">
                    {activeDoc.domain}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-1">{activeDoc.description}</p>
                <p className="text-[11px] font-mono text-zinc-500 mt-1">
                  Coleção: <span className="text-zinc-300">{activeDoc.collection}</span> · Arquivo:{' '}
                  <span className="text-zinc-300">{activeDoc.sourceFile}</span>
                </p>
              </div>

              <button
                onClick={copyTsSnippet}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copiado TS' : 'Copiar Interface'}
              </button>
            </div>

            <div className="space-y-2">
              {activeDoc.fields.map((f) => (
                <div
                  key={f.name}
                  className="rounded-xl bg-zinc-950/70 border border-zinc-800/80 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono font-bold text-white">{f.name}</span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
                      {f.type}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        f.required
                          ? 'bg-gold-500/15 text-gold-300 border border-gold-500/30'
                          : 'bg-zinc-900 text-zinc-500 border border-zinc-800'
                      }`}
                    >
                      {f.required ? 'Obrigatório' : 'Opcional'}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400">{f.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
