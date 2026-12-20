'use client';

import React from 'react';
import { Clock, Palette, Play } from 'lucide-react';
import type { VideoModelRecord, VideoModelScene } from '@/lib/video-models';
import type { VisualStyleRecord } from '@/lib/visual-styles';
import type { StageBrandPalette } from '@/components/effects/EffectStageFrame';
import type { VideoEffectItem } from '@/components/effects/EffectPreviewModal';
import SceneMasterCompositor from '@/components/studio/SceneMasterCompositor';

function escapeHtmlSafe(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function injectModelSceneCopy(rawHtml?: string, scene?: VideoModelScene | null): string {
  if (!rawHtml || !scene) return rawHtml || '';
  let html = rawHtml;
  const rawHeadline = (scene.headline || scene.title || '').trim();
  const shortHeadline = rawHeadline.length > 22 ? rawHeadline.slice(0, 20).trim() : rawHeadline;
  const headline = escapeHtmlSafe(shortHeadline);
  const kicker = escapeHtmlSafe((scene.act || 'IA').toUpperCase());
  const rawCaption = (scene.caption || '').trim();
  const caption = rawCaption ? escapeHtmlSafe(rawCaption.slice(0, 48)) : '';

  if (headline) {
    if (/<h1[\s>]/i.test(html)) {
      html = html.replace(/<h1([^>]*)>[\s\S]*?<\/h1>/i, `<h1$1>${headline}</h1>`);
    } else if (/<h2[\s>]/i.test(html)) {
      html = html.replace(/<h2([^>]*)>[\s\S]*?<\/h2>/i, `<h2$1>${headline}</h2>`);
    } else if (shortHeadline.length <= 16 && /<strong[\s>]/i.test(html)) {
      html = html.replace(/<strong([^>]*)>[^<]{2,26}<\/strong>/i, `<strong$1>${headline}</strong>`);
    }
    html = html.replace(/@suamarca/gi, rawHeadline.startsWith('@') ? headline : '@visualstudio');
  }
  if (kicker) {
    html = html.replace(/<small([^>]*)>[^<]{2,32}<\/small>/i, `<small$1>${kicker} · VÍDEO IA</small>`);
  }
  if (caption) {
    html = html.replace(/<p([^>]*)>[^<]{4,90}<\/p>/i, `<p$1>${caption}</p>`);
  }
  return html;
}

export interface VideoModelListCardProps {
  model: VideoModelRecord;
  defaultStyle: VisualStyleRecord | null;
  firstEffect: VideoEffectItem | null;
  brandPalette: StageBrandPalette | null;
  isHovered: boolean;
  onHoverChange: (hovered: boolean) => void;
  onPreview: (model: VideoModelRecord) => void;
  actionLabel?: string;
  extraActions?: React.ReactNode;
}

/**
 * Card reutilizável de listagem de Modelo de Vídeo (Cliente + ADM).
 * Exibe apenas estilo visual, tempo total, título, descrição resumida e botão Assistir Prévia no rodapé.
 */
export default function VideoModelListCard({
  model,
  defaultStyle,
  firstEffect,
  brandPalette,
  isHovered,
  onHoverChange,
  onPreview,
  actionLabel,
  extraActions,
}: VideoModelListCardProps) {
  const firstScene = model.scenes[0] || null;

  return (
    <div className="rounded-3xl bg-[#0a0a0a] border border-zinc-800 hover:border-gold-400/70 transition-all overflow-hidden grid grid-cols-1 sm:grid-cols-[200px_1fr]">
      {/* Thumbnail representativa no ponto médio/clímax da cena (autoplay apenas no hover) */}
      <button
        type="button"
        onClick={() => onPreview(model)}
        onMouseEnter={() => onHoverChange(true)}
        onMouseLeave={() => onHoverChange(false)}
        className="relative aspect-[9/16] sm:aspect-auto sm:h-full min-h-[290px] bg-[#09090B] border-b sm:border-b-0 sm:border-r border-zinc-800 overflow-hidden group"
      >
        {firstScene ? (
          <SceneMasterCompositor
            scene={firstScene}
            model={model}
            effect={firstEffect}
            injectedEffectHtml={injectModelSceneCopy(firstEffect?.htmlTemplate, firstScene)}
            activeStyle={defaultStyle}
            brandPalette={brandPalette}
            mediaOverrides={null}
            captionThemeId={model.defaultCaptionThemeId}
            mode={isHovered ? 'loop' : 'controlled'}
            currentTimeSec={Number(((firstScene.durationSec || 5) * 0.55).toFixed(2))}
            showAutoCaption={false}
          />
        ) : null}
      </button>

      {/* Detalhes limpos do Modelo */}
      <div className="p-5 flex flex-col justify-between gap-4">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {defaultStyle && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-[10px] font-bold text-zinc-200">
                <Palette className="w-3 h-3 text-gold-400" />
                {defaultStyle.name}
              </span>
            )}
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gold-500/15 border border-gold-500/30 text-[10px] font-bold text-gold-300">
              <Clock className="w-3 h-3" />
              {model.totalDurationSec}s
            </span>
          </div>

          <div>
            <h2 className="text-base font-black text-white">{model.name}</h2>
            <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed line-clamp-2">
              {model.description}
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2">
          {extraActions ? <div className="flex items-center gap-1.5">{extraActions}</div> : <div />}
          <button
            type="button"
            onClick={() => onPreview(model)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gold-500 text-black text-xs font-black hover:opacity-95 transition-opacity shadow-lg"
          >
            <Play className="w-3.5 h-3.5 fill-black" />
            <span>{actionLabel || `Assistir Prévia ${model.totalDurationSec}s`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
