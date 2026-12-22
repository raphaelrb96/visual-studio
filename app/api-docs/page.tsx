'use client';

import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  Code2,
  Compass,
  Copy,
  KeyRound,
  Layers,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
} from 'lucide-react';

interface EndpointParam {
  name: string;
  type: string;
  required: boolean;
  desc: string;
}

interface ApiEndpointDoc {
  id: string;
  method: 'GET' | 'POST';
  path: string;
  title: string;
  summary: string;
  params: EndpointParam[];
  curl: string;
  responseJson: string;
}

const TECHNICAL_ENDPOINTS: ApiEndpointDoc[] = [
  {
    id: 'ep-videos-generate',
    method: 'POST',
    path: '/api/v1/videos/generate',
    title: 'Gerar Vídeo Completo',
    summary: 'Inicia a produção assíncrona de um vídeo completo com roteiro, narração, trilha e renderização.',
    params: [
      { name: 'title', type: 'string', required: true, desc: 'Título do vídeo.' },
      { name: 'idea', type: 'string', required: true, desc: 'Descrição ou roteiro base do conteúdo.' },
      { name: 'aspectRatio', type: '"9:16" | "16:9" | "1:1"', required: false, desc: 'Formato de saída (padrão: "9:16").' },
      { name: 'quality', type: '"fast" | "studio" | "cinema"', required: false, desc: 'Perfil de qualidade do motor VideoTurbo.' },
      { name: 'webhookUrl', type: 'string', required: false, desc: 'URL HTTPS notificada quando o vídeo ficar pronto.' },
    ],
    curl: `curl -X POST https://api.videoturbo.com.br/api/v1/videos/generate \\
  -H "Authorization: Bearer vt_live_SUA_CHAVE" \\
  -H "Content-Type: application/json" \\
  -d '{
    "title": "Lançamento Coleção Inverno",
    "idea": "Vídeo curto destacando conforto, entrega rápida e garantia.",
    "aspectRatio": "9:16",
    "quality": "studio"
  }'`,
    responseJson: `{
  "ok": true,
  "jobId": "job_9f8a7b6c",
  "status": "queued",
  "estimatedSeconds": 45
}`,
  },
  {
    id: 'ep-videos-status',
    method: 'GET',
    path: '/api/v1/videos/{jobId}',
    title: 'Consultar Status & Download',
    summary: 'Retorna o progresso atual do processamento e, ao concluir, as URLs do vídeo MP4 e da capa.',
    params: [
      { name: 'jobId', type: 'string (path)', required: true, desc: 'Identificador retornado na criação do vídeo.' },
    ],
    curl: `curl -X GET https://api.videoturbo.com.br/api/v1/videos/job_9f8a7b6c \\
  -H "Authorization: Bearer vt_live_SUA_CHAVE"`,
    responseJson: `{
  "jobId": "job_9f8a7b6c",
  "status": "done",
  "progress": 100,
  "outputUrl": "https://cdn.videoturbo.com.br/renders/job_9f8a7b6c.mp4",
  "thumbnailUrl": "https://cdn.videoturbo.com.br/renders/job_9f8a7b6c.jpg"
}`,
  },
  {
    id: 'ep-media-image',
    method: 'POST',
    path: '/api/v1/media/image',
    title: 'Gerar Imagem',
    summary: 'Cria imagens de alta resolução alinhadas à identidade visual da marca.',
    params: [
      { name: 'prompt', type: 'string', required: true, desc: 'Descrição visual da cena desejada.' },
      { name: 'aspectRatio', type: '"9:16" | "16:9" | "1:1"', required: false, desc: 'Proporção da imagem.' },
      { name: 'quality', type: '"fast" | "hd"', required: false, desc: 'Velocidade vs. detalhamento.' },
    ],
    curl: `curl -X POST https://api.videoturbo.com.br/api/v1/media/image \\
  -H "Authorization: Bearer vt_live_SUA_CHAVE" \\
  -H "Content-Type: application/json" \\
  -d '{ "prompt": "Estúdio minimalista escuro com iluminação dourada", "aspectRatio": "16:9", "quality": "hd" }'`,
    responseJson: `{
  "ok": true,
  "imageUrl": "https://cdn.videoturbo.com.br/images/img_4412.png"
}`,
  },
  {
    id: 'ep-media-voice',
    method: 'POST',
    path: '/api/v1/media/voice',
    title: 'Síntese de Voz (TTS)',
    summary: 'Converte texto em narração natural em PT-BR com marcação de tempo por palavra.',
    params: [
      { name: 'text', type: 'string', required: true, desc: 'Texto completo da narração.' },
      { name: 'voiceProfile', type: '"natural" | "energetic" | "corporate" | "custom"', required: false, desc: 'Perfil de voz desejado.' },
      { name: 'referenceAudioUrl', type: 'string', required: false, desc: 'Áudio de referência (opcional, quando voiceProfile = "custom").' },
    ],
    curl: `curl -X POST https://api.videoturbo.com.br/api/v1/media/voice \\
  -H "Authorization: Bearer vt_live_SUA_CHAVE" \\
  -H "Content-Type: application/json" \\
  -d '{ "text": "Transforme qualquer ideia em vídeo pronto em minutos.", "voiceProfile": "natural" }'`,
    responseJson: `{
  "ok": true,
  "audioUrl": "https://cdn.videoturbo.com.br/audio/tts_8821.mp3",
  "durationSec": 4.2
}`,
  },
  {
    id: 'ep-media-lipsync',
    method: 'POST',
    path: '/api/v1/media/lipsync',
    title: 'Sincronia Labial (Lip-Sync)',
    summary: 'Sincroniza automaticamente os movimentos labiais de um vídeo com um áudio de narração.',
    params: [
      { name: 'videoUrl', type: 'string', required: true, desc: 'URL pública do vídeo base.' },
      { name: 'audioUrl', type: 'string', required: true, desc: 'URL pública do áudio de voz.' },
    ],
    curl: `curl -X POST https://api.videoturbo.com.br/api/v1/media/lipsync \\
  -H "Authorization: Bearer vt_live_SUA_CHAVE" \\
  -H "Content-Type: application/json" \\
  -d '{ "videoUrl": "https://.../avatar.mp4", "audioUrl": "https://.../voz.mp3" }'`,
    responseJson: `{
  "ok": true,
  "outputUrl": "https://cdn.videoturbo.com.br/lipsync/ls_3019.mp4"
}`,
  },
  {
    id: 'ep-media-faceswap',
    method: 'POST',
    path: '/api/v1/media/faceswap',
    title: 'Troca de Rosto em Vídeo',
    summary: 'Substitui o rosto principal em um vídeo mantendo iluminação e expressões naturais.',
    params: [
      { name: 'sourceFaceUrl', type: 'string', required: true, desc: 'URL da foto nítida do rosto de origem.' },
      { name: 'targetVideoUrl', type: 'string', required: true, desc: 'URL do vídeo de destino.' },
      { name: 'enhanceFace', type: 'boolean', required: false, desc: 'Ativa restauração facial em alta definição (padrão: true).' },
    ],
    curl: `curl -X POST https://api.videoturbo.com.br/api/v1/media/faceswap \\
  -H "Authorization: Bearer vt_live_SUA_CHAVE" \\
  -H "Content-Type: application/json" \\
  -d '{ "sourceFaceUrl": "https://.../rosto.png", "targetVideoUrl": "https://.../cena.mp4", "enhanceFace": true }'`,
    responseJson: `{
  "ok": true,
  "outputUrl": "https://cdn.videoturbo.com.br/faceswap/fs_7120.mp4"
}`,
  },
];

const HTTP_CODES = [
  { code: '200 / 202', meaning: 'Sucesso', desc: 'Requisição concluída ou aceita para processamento assíncrono.' },
  { code: '400', meaning: 'Bad Request', desc: 'Parâmetro obrigatório ausente ou formato JSON inválido.' },
  { code: '401', meaning: 'Unauthorized', desc: 'Chave de API ausente, inválida ou revogada.' },
  { code: '429', meaning: 'Too Many Requests', desc: 'Limite de requisições por minuto atingido.' },
  { code: '500', meaning: 'Internal Error', desc: 'Erro inesperado no servidor. Tente novamente em instantes.' },
];

export default function PublicApiDocsPage() {
  const [section, setSection] = useState<'guide' | 'reference'>('guide');
  const [dark, setDark] = useState(true);
  const [activeAnchor, setActiveAnchor] = useState('guide-overview');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const navigateTo = (targetSection: 'guide' | 'reference', anchorId: string) => {
    setSection(targetSection);
    setActiveAnchor(anchorId);
    requestAnimationFrame(() => {
      document.getElementById(anchorId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const copyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const bgMain = dark ? 'bg-[#050505] text-zinc-100' : 'bg-zinc-50 text-zinc-900';
  const bgSurface = dark ? 'bg-[#0a0a0a] border-zinc-800' : 'bg-white border-zinc-200';
  const bgSubtle = dark ? 'bg-zinc-950 border-zinc-800' : 'bg-zinc-100/80 border-zinc-200';
  const textMuted = dark ? 'text-zinc-400' : 'text-zinc-600';
  const textStrong = dark ? 'text-white' : 'text-zinc-950';

  return (
    <div className={`min-h-screen flex flex-col transition-colors ${bgMain}`}>
      {/* Top Header */}
      <header className={`sticky top-0 z-30 border-b backdrop-blur-md ${dark ? 'bg-[#0a0a0a]/90 border-zinc-800/80' : 'bg-white/90 border-zinc-200'}`}>
        <div className="max-w-[1440px] mx-auto px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gold-500/15 border border-gold-500/35 flex items-center justify-center">
              <BookOpen className="w-4 h-4 text-gold-500" />
            </div>
            <div>
              <span className={`text-sm font-black tracking-tight ${textStrong}`}>VideoTurbo API</span>
              <span className="ml-2 text-[10px] font-mono px-2 py-0.5 rounded-full bg-gold-500/15 text-gold-500 border border-gold-500/30">
                v1.0
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className={`flex items-center gap-1 p-1 rounded-xl border ${bgSubtle}`}>
              <button
                type="button"
                onClick={() => navigateTo('guide', 'guide-overview')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  section === 'guide' ? 'bg-gold-500 text-black' : `${textMuted} hover:${textStrong}`
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                Guia Rápido
              </button>
              <button
                type="button"
                onClick={() => navigateTo('reference', 'ref-auth')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  section === 'reference' ? 'bg-gold-500 text-black' : `${textMuted} hover:${textStrong}`
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                Referência Técnica
              </button>
            </div>

            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              title={dark ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
              className={`p-2 rounded-xl border transition-colors ${bgSubtle} hover:border-gold-500/50`}
            >
              {dark ? <Sun className="w-4 h-4 text-gold-400" /> : <Moon className="w-4 h-4 text-zinc-700" />}
            </button>
          </div>
        </div>
      </header>

      {/* Body with Fixed Left Sidebar */}
      <div className="max-w-[1440px] w-full mx-auto flex-1 flex">
        <aside className={`hidden lg:block w-64 shrink-0 border-r ${dark ? 'border-zinc-800/80 bg-[#070709]' : 'border-zinc-200 bg-white'} sticky top-[61px] h-[calc(100vh-61px)] overflow-y-auto p-5 space-y-6`}>
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-widest text-gold-500 px-2">
              Guia Rápido
            </p>
            {[
              { id: 'guide-overview', label: 'Visão Geral' },
              { id: 'guide-steps', label: 'Comece em 3 Passos' },
              { id: 'guide-capabilities', label: 'O que Automatizar' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo('guide', item.id)}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  activeAnchor === item.id && section === 'guide'
                    ? 'bg-gold-500/15 text-gold-500'
                    : `${textMuted} hover:${textStrong}`
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-widest text-gold-500 px-2">
              Referência Técnica
            </p>
            <button
              type="button"
              onClick={() => navigateTo('reference', 'ref-auth')}
              className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeAnchor === 'ref-auth' && section === 'reference'
                  ? 'bg-gold-500/15 text-gold-500'
                  : `${textMuted} hover:${textStrong}`
              }`}
            >
              Autenticação & Base URL
            </button>
            {TECHNICAL_ENDPOINTS.map((ep) => (
              <button
                key={ep.id}
                type="button"
                onClick={() => navigateTo('reference', ep.id)}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center justify-between gap-2 transition-colors ${
                  activeAnchor === ep.id && section === 'reference'
                    ? 'bg-gold-500/15 text-gold-500 font-semibold'
                    : `${textMuted} hover:${textStrong}`
                }`}
              >
                <span className="truncate">{ep.title}</span>
                <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-gold-500/15 text-gold-500 shrink-0">
                  {ep.method}
                </span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigateTo('reference', 'ref-http-codes')}
              className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeAnchor === 'ref-http-codes' && section === 'reference'
                  ? 'bg-gold-500/15 text-gold-500'
                  : `${textMuted} hover:${textStrong}`
              }`}
            >
              Códigos HTTP
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 px-6 md:px-10 py-8 space-y-8">
          {section === 'guide' ? (
            <div className="space-y-8 max-w-4xl">
              <section id="guide-overview" className={`rounded-3xl border p-7 space-y-3 ${bgSurface}`}>
                <p className="text-xs font-bold uppercase tracking-widest text-gold-500">
                  Comece em minutos
                </p>
                <h1 className={`text-3xl font-black tracking-tight ${textStrong}`}>
                  Automatize a criação de vídeos com a API VideoTurbo
                </h1>
                <p className={`text-sm leading-relaxed ${textMuted}`}>
                  Com a API da VideoTurbo, seu aplicativo, loja ou automação envia uma ideia e recebe vídeos prontos em MP4 — com voz natural, legendas, imagens, sincronia labial e trilha sonora, sem precisar saber nada sobre edição de vídeo.
                </p>
              </section>

              <section id="guide-steps" className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    step: '01',
                    title: 'Pegue sua Chave de API',
                    desc: 'Gere uma chave secreta (vt_live_...) no painel da sua conta. Ela identifica seu projeto com segurança.',
                    icon: KeyRound,
                  },
                  {
                    step: '02',
                    title: 'Envie o Pedido do Vídeo',
                    desc: 'Mande um texto simples com o título, a ideia e o formato desejado (vertical, horizontal ou quadrado).',
                    icon: Sparkles,
                  },
                  {
                    step: '03',
                    title: 'Receba o MP4 Pronto',
                    desc: 'Nossa nuvem produz tudo automaticamente e devolve o link do vídeo pronto para baixar ou publicar.',
                    icon: Layers,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.step} className={`rounded-2xl border p-5 space-y-3 ${bgSurface}`}>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-bold text-gold-500">PASSO {item.step}</span>
                        <Icon className="w-4 h-4 text-gold-500" />
                      </div>
                      <h2 className={`text-base font-bold ${textStrong}`}>{item.title}</h2>
                      <p className={`text-xs leading-relaxed ${textMuted}`}>{item.desc}</p>
                    </div>
                  );
                })}
              </section>

              <section id="guide-capabilities" className={`rounded-2xl border p-6 space-y-4 ${bgSurface}`}>
                <h2 className={`text-base font-black ${textStrong}`}>O que você pode automatizar</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {[
                    { t: 'Vídeos Completos', d: 'Reels, Shorts, TikToks e VSLs prontos a partir de um texto.' },
                    { t: 'Imagens Sob Medida', d: 'Capas, cenários e artes alinhadas às cores da sua marca.' },
                    { t: 'Narração Natural', d: 'Vozes realistas em português com opção de clonar sua própria voz.' },
                    { t: 'Sincronia Labial', d: 'Faça apresentadores e avatares falarem qualquer roteiro.' },
                    { t: 'Troca de Rosto', d: 'Personalize vídeos mantendo iluminação e expressão natural.' },
                    { t: 'Webhooks Automáticos', d: 'Seja avisado no seu sistema assim que o vídeo terminar.' },
                  ].map((cap) => (
                    <div key={cap.t} className={`rounded-xl border p-3.5 space-y-1 ${bgSubtle}`}>
                      <p className={`font-bold ${textStrong}`}>{cap.t}</p>
                      <p className={`leading-relaxed ${textMuted}`}>{cap.d}</p>
                    </div>
                  ))}
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => navigateTo('reference', 'ref-auth')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-black text-xs font-black transition-colors"
                  >
                    <Terminal className="w-3.5 h-3.5" />
                    Ir para a Referência Técnica (Desenvolvedores)
                  </button>
                </div>
              </section>
            </div>
          ) : (
            <div className="space-y-8 max-w-5xl">
              <section id="ref-auth" className={`rounded-2xl border p-6 space-y-4 ${bgSurface}`}>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-gold-500" />
                  <h2 className={`text-lg font-black ${textStrong}`}>Autenticação & Base URL</h2>
                </div>
                <p className={`text-xs leading-relaxed ${textMuted}`}>
                  Todas as requisições devem ser feitas via HTTPS enviando sua chave no cabeçalho{' '}
                  <code className="text-emerald-500 font-mono">Authorization: Bearer vt_live_...</code> (ou{' '}
                  <code className="text-emerald-500 font-mono">x-api-key</code>). Nunca exponha sua chave em código front-end público.
                </p>
                <div className={`rounded-xl border p-3.5 font-mono text-xs text-gold-500 ${bgSubtle}`}>
                  Base URL: https://api.videoturbo.com.br
                </div>
              </section>

              {TECHNICAL_ENDPOINTS.map((ep) => (
                <section key={ep.id} id={ep.id} className={`rounded-2xl border p-6 space-y-4 scroll-mt-20 ${bgSurface}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-[11px] font-mono font-black px-2 py-0.5 rounded bg-gold-500/20 text-gold-500 border border-gold-500/40">
                        {ep.method}
                      </span>
                      <code className={`text-sm font-mono font-bold ${textStrong}`}>{ep.path}</code>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(ep.id, ep.curl)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold ${bgSubtle} ${textStrong}`}
                    >
                      {copiedId === ep.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedId === ep.id ? 'Copiado' : 'Copiar cURL'}
                    </button>
                  </div>

                  <p className={`text-xs ${textMuted}`}>{ep.summary}</p>

                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Parâmetros</p>
                    <div className={`divide-y ${dark ? 'divide-zinc-800/80' : 'divide-zinc-200'} rounded-xl border ${bgSubtle}`}>
                      {ep.params.map((p) => (
                        <div key={p.name} className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 flex-wrap">
                            <code className={`font-mono font-bold ${textStrong}`}>{p.name}</code>
                            <span className="text-[11px] font-mono text-emerald-500">{p.type}</span>
                            {p.required && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gold-500/15 text-gold-500 border border-gold-500/30">
                                obrigatório
                              </span>
                            )}
                          </div>
                          <span className={textMuted}>{p.desc}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Exemplo Request (cURL)</p>
                      <pre className="rounded-xl bg-zinc-950 border border-zinc-800 p-3.5 overflow-x-auto text-[11px] font-mono text-emerald-300/90 leading-relaxed">
                        <code>{ep.curl}</code>
                      </pre>
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Exemplo Response (JSON)</p>
                      <pre className="rounded-xl bg-zinc-950 border border-zinc-800 p-3.5 overflow-x-auto text-[11px] font-mono text-gold-200/90 leading-relaxed">
                        <code>{ep.responseJson}</code>
                      </pre>
                    </div>
                  </div>
                </section>
              ))}

              <section id="ref-http-codes" className={`rounded-2xl border p-6 space-y-3 scroll-mt-20 ${bgSurface}`}>
                <h2 className={`text-base font-black ${textStrong}`}>Códigos de Status HTTP</h2>
                <div className={`divide-y ${dark ? 'divide-zinc-800/80' : 'divide-zinc-200'} rounded-xl border ${bgSubtle}`}>
                  {HTTP_CODES.map((c) => (
                    <div key={c.code} className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2.5">
                        <code className="font-mono font-bold text-gold-500">{c.code}</code>
                        <span className={`font-semibold ${textStrong}`}>{c.meaning}</span>
                      </div>
                      <span className={textMuted}>{c.desc}</span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
