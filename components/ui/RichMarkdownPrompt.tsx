'use client';

import React from 'react';

interface RichMarkdownPromptProps {
  content: string;
  className?: string;
  /** Quando true, interpreta visualmente um prompt `compact` em seções, bullets e JSON identado sem alterar o texto real enviado à IA */
  formatCompact?: boolean;
}

function wrapCatalogTokens(itemsStr: string): string {
  return itemsStr
    .split(/,\s*/)
    .filter(Boolean)
    .map((item) => {
      const clean = item.trim();
      if (clean.startsWith('`')) return clean;
      const parenIdx = clean.indexOf('(');
      if (parenIdx > 0) {
        const id = clean.slice(0, parenIdx).trim();
        const meta = clean.slice(parenIdx).trim();
        return `\`${id}\` ${meta}`;
      }
      return `\`${clean}\``;
    })
    .join(' · ');
}

function interpretCompactToRichMarkdown(raw: string): string {
  if (!raw) return '';
  const lines = raw.split('\n');
  const out: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // 1. Linha de JSON puro minificado -> formata bonitinho dentro de bloco ```json
    if (
      (line.startsWith('{') && line.endsWith('}')) ||
      (line.startsWith('[') && line.endsWith(']'))
    ) {
      try {
        const parsed = JSON.parse(line);
        out.push(`\`\`\`json\n${JSON.stringify(parsed, null, 2)}\n\`\`\``);
        continue;
      } catch {
        out.push(`\`\`\`json\n${line}\n\`\`\``);
        continue;
      }
    }

    // 2. Cabeçalho compacto de identidade
    if (line.startsWith('Marca: Vídeo Turbo')) {
      out.push(`### Identidade da Marca (Compact)`);
      out.push(`- ${line.replace('Vídeo Turbo', '**Vídeo Turbo**')}`);
      continue;
    }

    // 3. Contexto inline separado por " | " (Marca:... | Título:... | Briefing:...)
    if (line.includes(' | ') && /^(Marca|Título|Briefing|Estilo|Formato|Min):/.test(line)) {
      out.push(`### Contexto da Execução`);
      const parts = line.split(/\s*\|\s*/);
      for (const p of parts) {
        const colon = p.indexOf(':');
        if (colon > 0) {
          const k = p.slice(0, colon).trim();
          const v = p.slice(colon + 1).trim();
          out.push(`- **${k}:** ${v}`);
        } else {
          out.push(`- ${p}`);
        }
      }
      continue;
    }

    // 4. Regras canônicas de paleta / narrativa / curadoria / geração visual
    if (line.startsWith('Paleta da marca')) {
      out.push(`### Identidade & Paleta Dual-Color`);
      const sentences = line.split(/\.\s+/).filter(Boolean);
      for (const s of sentences) {
        out.push(`- ${s.endsWith('.') ? s : `${s}.`}`);
      }
      continue;
    }
    if (line.startsWith('PT-BR natural')) {
      out.push(`### Lei Narrativa-Primeiro`);
      const sentences = line.split(/\.\s+/).filter(Boolean);
      for (const s of sentences) {
        out.push(`- ${s.endsWith('.') ? s : `${s}.`}`);
      }
      continue;
    }
    if (line.startsWith('Considerar somente ativos')) {
      out.push(`### Curadoria & Mídias da Marca`);
      out.push(`- ${line}`);
      continue;
    }
    if (line.startsWith('Prompt visual em inglês')) {
      out.push(`### Geração Visual Sob Demanda`);
      out.push(`- ${line}`);
      continue;
    }

    // 5. Catálogos completos (Estilos:, Legendas:, Áudio:, Efeitos:, etc.)
    if (line === 'Efeitos:' || line.startsWith('Respeite min Xs')) {
      if (line.startsWith('Respeite min Xs')) {
        out.push(`### Catálogo Completo · Efeitos Visuais`);
        out.push(`- ${line}`);
      }
      continue;
    }
    const catalogMatch = line.match(
      /^(.*?)(Estilos|Legendas|Modelos|Efeitos|Ambientes|Personagens|Objetos|Áudio|BGM|SFX)(?:\(top\))?:\s*(.+)$/
    );
    if (catalogMatch) {
      const prefixNote = catalogMatch[1].trim();
      const catName = catalogMatch[2].trim();
      const itemsStr = catalogMatch[3].trim();
      out.push(`### Catálogo Completo · ${catName}`);
      if (prefixNote) out.push(`- ${prefixNote}`);
      out.push(`- ${wrapCatalogTokens(itemsStr)}`);
      continue;
    }

    if (line.startsWith('Transições:')) {
      out.push(`### Transições Nativas`);
      out.push(`- ${wrapCatalogTokens(line.slice('Transições:'.length).trim())}`);
      continue;
    }

    // 6. Skills compactas
    if (line.startsWith('Skills:')) {
      out.push(`### Skills Ativas (Compact)`);
      const body = line.slice('Skills:'.length).trim();
      const items = body.split(/\.\s+/).filter(Boolean);
      for (const it of items) {
        out.push(`- ${it.endsWith('.') ? it : `${it}.`}`);
      }
      continue;
    }

    // 7. Cabeçalho do Schema JSON
    if (/^(JSON|Retorne APENAS JSON)/i.test(line)) {
      out.push(`### Contrato de Retorno (Schema JSON)`);
      out.push(`- **${line}**`);
      continue;
    }

    // 8. Instrução direta
    if (line.startsWith('Instrução:')) {
      out.push(`### Instrução do Operador`);
      out.push(`- ${line.slice('Instrução:'.length).trim()}`);
      continue;
    }

    out.push(line);
  }

  return out.join('\n\n');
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

export default function RichMarkdownPrompt({
  content,
  className = '',
  formatCompact = false,
}: RichMarkdownPromptProps) {
  if (!content) return null;

  const displayContent = formatCompact ? interpretCompactToRichMarkdown(content) : content;

  // Split by fenced code blocks ```...```
  const segments = displayContent.split(/(```[\s\S]*?```)/g);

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
