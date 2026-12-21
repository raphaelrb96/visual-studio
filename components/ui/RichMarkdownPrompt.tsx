'use client';

import React from 'react';

interface RichMarkdownPromptProps {
  content: string;
  className?: string;
}

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-bold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 mx-0.5 rounded bg-zinc-900 border border-zinc-800 text-emerald-300 font-mono text-[11px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export default function RichMarkdownPrompt({ content, className = '' }: RichMarkdownPromptProps) {
  if (!content) return null;

  // Split by fenced code blocks ```...```
  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className={`space-y-3 text-xs leading-relaxed text-zinc-300 ${className}`}>
      {segments.map((seg, segIdx) => {
        if (seg.startsWith('```') && seg.endsWith('```')) {
          const lines = seg.slice(3, -3).split('\n');
          const lang = lines[0]?.trim() || 'json';
          const code = lines.slice(1).join('\n').trim() || lines.join('\n').trim();
          return (
            <div
              key={segIdx}
              className="rounded-xl bg-[#050505] border border-gold-500/25 overflow-hidden my-2"
            >
              <div className="px-3 py-1.5 bg-zinc-950 border-b border-zinc-800/80 flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-gold-400">
                  {lang}
                </span>
              </div>
              <pre className="p-3 overflow-x-auto text-[11px] font-mono text-emerald-300/90 leading-relaxed">
                <code>{code}</code>
              </pre>
            </div>
          );
        }

        const lines = seg.split('\n');
        return (
          <div key={segIdx} className="space-y-1.5">
            {lines.map((line, lineIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={lineIdx} className="h-1" />;

              if (trimmed.startsWith('### ')) {
                return (
                  <h4
                    key={lineIdx}
                    className="text-xs font-black uppercase tracking-wider text-gold-400 pt-2 pb-0.5 border-b border-zinc-800/70"
                  >
                    {trimmed.slice(4)}
                  </h4>
                );
              }
              if (trimmed.startsWith('## ')) {
                return (
                  <h3 key={lineIdx} className="text-sm font-black text-white pt-2">
                    {trimmed.slice(3)}
                  </h3>
                );
              }
              if (trimmed.startsWith('# ')) {
                return (
                  <h2 key={lineIdx} className="text-base font-black text-gold-300 pt-2">
                    {trimmed.slice(2)}
                  </h2>
                );
              }
              if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2 pl-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-gold-400 mt-1.5 shrink-0" />
                    <span className="flex-1">{renderInlineBold(trimmed.slice(2))}</span>
                  </div>
                );
              }

              return <p key={lineIdx}>{renderInlineBold(trimmed)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}
