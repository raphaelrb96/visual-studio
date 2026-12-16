'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Layers,
  Sparkles,
  Play,
  Loader2,
  X,
  ArrowRight,
  Wand2,
  Copy,
  Check,
  Camera,
  Sun,
  Volume2,
} from 'lucide-react';
import type { RegistryStyleEntry } from '@/lib/style-registry';
import { buildEffectExtractorPrompt } from '@/lib/prompt-manifest';

interface LibraryEffectItem {
  id: string;
  name: string;
  category?: string;
  description?: string;
  whenToUse?: string;
  durationSec?: number;
  energyLevel?: string;
  camera?: { movement?: string };
  lighting?: { style?: string };
  environment?: { backdropType?: string };
  audio?: { suggestedSfx?: string };
  htmlTemplate?: string;
  cssTemplate?: string;
  gsapTimeline?: string;
  source?: string;
}

export default function TemplatesPage() {
  const [styles, setStyles] = useState<RegistryStyleEntry[]>([]);
  const [effects, setEffects] = useState<LibraryEffectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [modalStyle, setModalStyle] = useState<RegistryStyleEntry | null>(null);
  const [previewEffect, setPreviewEffect] = useState<LibraryEffectItem | null>(null);
  const [showExtractor, setShowExtractor] = useState(false);
  const [refUrl, setRefUrl] = useState('');
  const [refNotes, setRefNotes] = useState('');
  const [copiedExt, setCopiedExt] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch('/api/studio/styles').then((r) => r.json()).catch(() => ({})),
      fetch('/api/studio/effects').then((r) => r.json()).catch(() => ({})),
    ])
      .then(([stylesData, effectsData]) => {
        if (Array.isArray(stylesData?.styles)) setStyles(stylesData.styles);
        if (Array.isArray(effectsData?.effects)) setEffects(effectsData.effects);
      })
      .finally(() => setLoading(false));
  }, []);

  const extractorPrompt = buildEffectExtractorPrompt({
    referenceUrl: refUrl.trim() || 'https://pin.it/... ou caminho local do vídeo',
    notes: refNotes.trim() || undefined,
  });

  const handleCopyExtractor = async () => {
    await navigator.clipboard.writeText(extractorPrompt);
    setCopiedExt(true);
    setTimeout(() => setCopiedExt(false), 2500);
  };

  const categories = ['Todos', ...Array.from(new Set(styles.map((s) => s.category)))];
  const filtered =
    selectedCategory === 'Todos'
      ? styles
      : styles.filter((s) => s.category === selectedCategory);

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-7">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold-500/10 border border-gold-500/20 text-gold-300 text-xs font-bold mb-2">
            <Layers className="w-3.5 h-3.5" />
            <span>Modelos Prontos do VideoTurbo</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Modelos e Estilos
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Passe o mouse para assistir em tela cheia no formato Reels/Stories ou clique para ampliar.
          </p>
        </div>

        <Link
          href="/create"
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 hover:brightness-110 text-black font-bold text-xs flex items-center gap-2 shadow-lg shadow-gold-600/25 self-start"
        >
          <Sparkles className="w-4 h-4" />
          <span>Ir para Gerador de Prompt</span>
        </Link>
      </div>

      {/* Card Extrair Efeitos Visuais via Motor Local */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-[#0d0d0d] via-[#0a0a0a] to-[#080808] border border-gold-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-gold-400" />
            <h2 className="text-sm font-black text-white">
              Extrator de Efeitos Visuais Atômicos (Schema v2.0)
            </h2>
          </div>
          <p className="text-xs text-zinc-400 max-w-2xl leading-relaxed">
            Suba a URL de qualquer vídeo de referência para o motor detectar cada efeito visual (câmera, iluminação, ambiente, sujeito 2D/3D e GSAP) e cadastrar automaticamente na sua Biblioteca de Efeitos via <code className="text-gold-300">POST /api/studio/effects</code>.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowExtractor(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black text-xs font-bold shadow-lg hover:opacity-95 shrink-0"
        >
          <Wand2 className="w-4 h-4" />
          Extrair Efeitos de Vídeo
        </button>
      </div>

      {/* Biblioteca de Efeitos Visuais Extraídos / Runtime (Schema v2.0) */}
      {effects.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black uppercase tracking-wider text-gold-400 flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              Biblioteca de Efeitos Visuais ({effects.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {effects.map((fx) => (
              <div
                key={fx.id}
                className="p-4 rounded-2xl bg-[#0a0a0a] border border-zinc-800 hover:border-gold-500/40 transition-all flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">{fx.name}</h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gold-500/15 text-gold-300 border border-gold-500/30 shrink-0">
                      {fx.category || 'motion'}
                    </span>
                  </div>
                  {fx.description && (
                    <p className="text-xs text-zinc-400 line-clamp-2">{fx.description}</p>
                  )}
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-mono text-zinc-300">
                    {fx.camera?.movement && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800">
                        <Camera className="w-3 h-3 text-gold-400" />
                        {fx.camera.movement}
                      </span>
                    )}
                    {fx.lighting?.style && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800">
                        <Sun className="w-3 h-3 text-gold-400" />
                        {fx.lighting.style}
                      </span>
                    )}
                    {fx.audio?.suggestedSfx && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800">
                        <Volume2 className="w-3 h-3 text-gold-400" />
                        {fx.audio.suggestedSfx}
                      </span>
                    )}
                  </div>
                </div>

                {fx.htmlTemplate && (
                  <button
                    type="button"
                    onClick={() => setPreviewEffect(fx)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-xs font-bold text-gold-300 border border-zinc-800"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Preview ao Vivo
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filtro de Categorias */}
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
              selectedCategory === cat
                ? 'bg-gold-600 text-black shadow-md shadow-gold-600/20'
                : 'bg-[#0a0a0a] text-zinc-400 border border-zinc-800 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grade Imersiva 9:16 (Estilo Reels / Stories) */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-zinc-400 gap-3 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-gold-400" />
          <span>Carregando prévias em vídeo...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
          {filtered.map((style) => (
            <div
              key={style.id}
              className="group relative aspect-[9/16] rounded-3xl overflow-hidden bg-black border border-zinc-800 hover:border-gold-400 shadow-xl transition-all flex flex-col justify-end"
            >
              {/* Vídeo tela cheia 9:16 */}
              {style.preview_video ? (
                <video
                  src={style.preview_video}
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  onMouseEnter={(e) => e.currentTarget.play().catch(() => {})}
                  onMouseLeave={(e) => {
                    e.currentTarget.pause();
                    e.currentTarget.currentTime = 0;
                  }}
                  onClick={() => setModalStyle(style)}
                  className="absolute inset-0 w-full h-full object-cover cursor-pointer transition-transform duration-500 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-zinc-500 gap-2 bg-zinc-950">
                  <Play className="w-8 h-8 opacity-40" />
                  <span className="text-xs">Sem prévia</span>
                </div>
              )}

              {/* Gradientes superior e inferior */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/75 to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/95 via-black/65 to-transparent" />

              {/* Badges no topo */}
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-10">
                <span className="px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md text-[10px] font-bold text-gold-300 border border-white/10 truncate">
                  {style.category}
                </span>
                <button
                  type="button"
                  onClick={() => setModalStyle(style)}
                  title="Assistir ampliado"
                  className="p-1.5 rounded-full bg-black/65 hover:bg-gold-600 backdrop-blur-md text-black border border-white/10 transition-colors"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                </button>
              </div>

              {/* Conteúdo sobreposto na base */}
              <div className="relative z-10 p-4 space-y-3">
                <div className="space-y-1">
                  <h2 className="text-base font-black text-white leading-tight drop-shadow">
                    {style.name}
                  </h2>
                  <p className="text-[11px] text-zinc-300 line-clamp-2 leading-snug">
                    {style.description}
                  </p>
                </div>

                <Link
                  href={`/create?style=${encodeURIComponent(style.id)}`}
                  className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 hover:brightness-110 text-black text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-lg shadow-gold-950/60"
                >
                  <span>Usar este Estilo</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Player Fullscreen 9:16 */}
      {modalStyle && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModalStyle(null)}
        >
          <div
            className="bg-[#0a0a0a] border border-zinc-700 rounded-3xl max-w-md w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-800">
              <div className="min-w-0">
                <h3 className="text-sm font-black text-white truncate">{modalStyle.name}</h3>
                <p className="text-[11px] text-zinc-400">{modalStyle.category}</p>
              </div>
              <button
                onClick={() => setModalStyle(null)}
                className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center">
              {modalStyle.preview_video && (
                <video
                  src={modalStyle.preview_video}
                  controls
                  autoPlay
                  loop
                  className="max-h-[68vh] w-full object-contain"
                />
              )}
            </div>
            <div className="p-4 flex items-center justify-between gap-3 border-t border-zinc-800">
              <p className="text-[11px] text-zinc-400 line-clamp-2 flex-1">
                {modalStyle.description}
              </p>
              <Link
                href={`/create?style=${encodeURIComponent(modalStyle.id)}`}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black text-xs font-bold shrink-0"
              >
                Usar Estilo
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Modal Lateral: Extrator de Efeitos Visuais */}
      {showExtractor && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end"
          onClick={() => setShowExtractor(false)}
        >
          <aside
            className="w-full max-w-2xl h-full bg-[#0a0a0a] border-l border-zinc-800 flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-800">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-gold-400">
                  Extrator de Efeitos • Schema v2.0
                </span>
                <h2 className="text-base font-black text-white flex items-center gap-2 mt-0.5">
                  <Wand2 className="w-4 h-4 text-gold-400" />
                  Extrair Efeitos de Vídeo de Referência
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowExtractor(false)}
                className="p-2 rounded-xl bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 flex-1">
              <div>
                <label className="text-[10px] font-bold uppercase text-zinc-400 block mb-1.5">
                  URL ou Caminho do Vídeo de Referência
                </label>
                <input
                  type="text"
                  value={refUrl}
                  onChange={(e) => setRefUrl(e.target.value)}
                  placeholder="https://pin.it/... ou URL MP4 / Archive.org"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-gold-500"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-zinc-400 block mb-1.5">
                  Observações / Foco da Extração (opcional)
                </label>
                <textarea
                  rows={3}
                  value={refNotes}
                  onChange={(e) => setRefNotes(e.target.value)}
                  placeholder="Ex.: Foque nos movimentos de câmera 3D, transições de íris e entrada dos cards..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-gold-500"
                />
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 block">
                  Prompt de Extração (Schema v2.0 + POST /api/studio/effects)
                </span>
                <pre className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-zinc-300 whitespace-pre-wrap max-h-80 overflow-y-auto">
                  {extractorPrompt}
                </pre>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-zinc-800 bg-[#0a0a0a] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowExtractor(false)}
                className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-zinc-300"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={handleCopyExtractor}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black text-xs font-bold shadow-lg hover:opacity-95"
              >
                {copiedExt ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedExt ? 'Prompt Copiado!' : 'Copiar Prompt Extrator'}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Modal Preview ao Vivo de Efeito */}
      {previewEffect && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewEffect(null)}
        >
          <div
            className="w-full max-w-md bg-[#0a0a0a] border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-zinc-800">
              <div>
                <h3 className="text-sm font-bold text-white">{previewEffect.name}</h3>
                <p className="text-[11px] text-zinc-400">{previewEffect.whenToUse || previewEffect.category}</p>
              </div>
              <button
                onClick={() => setPreviewEffect(null)}
                className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-[9/16] max-h-[70vh] w-full bg-black">
              <iframe
                title={previewEffect.name}
                sandbox="allow-scripts"
                className="w-full h-full border-0"
                srcDoc={`<!DOCTYPE html><html><head><meta charset="UTF-8"><script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script><style>html,body{margin:0;width:100%;height:100%;background:#070B14;color:#fff;display:flex;align-items:center;justify-content:center;font-family:sans-serif;overflow:hidden;}${previewEffect.cssTemplate || ''}</style></head><body><div id="fx-root">${previewEffect.htmlTemplate || ''}</div><script>const tl=gsap.timeline({repeat:-1,repeatDelay:0.8});const palette={primary:'#1C75BC',accent:'#3B82F6',highlight:'#38BDF8',pixAccent:'#10B981'};try{new Function('tl','el','t0','dur','palette','gsap',${JSON.stringify(previewEffect.gsapTimeline || '')})(tl,document.getElementById('fx-root'),0,${previewEffect.durationSec || 5},palette,gsap);}catch(e){console.error(e);}</script></body></html>`}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
