'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Star } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  isFavorite?: boolean;
  badge?: string;
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  direction?: 'down' | 'up';
  className?: string;
}

export default function Select({
  value,
  onChange,
  options,
  placeholder = 'Selecionar...',
  disabled = false,
  size = 'md',
  direction = 'down',
  className = '',
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const selectedOption = options.find((o) => o.value === value);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const paddingClass = size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-3.5 py-2 text-xs';
  const menuPositionClass =
    direction === 'up' ? 'bottom-full mb-1.5' : 'top-full mt-1.5';

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2.5 rounded-xl bg-[#0a0a0a]/95 border transition-all font-semibold text-left ${paddingClass} ${
          disabled
            ? 'border-zinc-800/70 text-zinc-500 cursor-not-allowed opacity-60'
            : open
              ? 'border-gold-500/70 text-white ring-2 ring-gold-500/20 shadow-lg shadow-gold-500/10'
              : 'border-zinc-700/80 text-zinc-200 hover:border-zinc-600 hover:bg-zinc-900/90'
        }`}
      >
        <span className="truncate flex items-center gap-1.5 min-w-0">
          {selectedOption?.isFavorite && (
            <Star className="w-3 h-3 text-gold-400 fill-gold-400 shrink-0" />
          )}
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-gold-400' : ''
          }`}
        />
      </button>

      {open && !disabled && (
        <div
          className={`absolute left-0 ${menuPositionClass} min-w-full w-max max-w-xs z-50 rounded-xl bg-[#0a0a0a]/98 backdrop-blur-xl border border-zinc-700/90 shadow-2xl shadow-black/70 py-1.5 max-h-64 overflow-y-auto`}
        >
          {options.length === 0 ? (
            <div className="px-3 py-2 text-xs text-zinc-500">Nenhuma opção</div>
          ) : (
            options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-xs flex items-center justify-between gap-3 text-left transition-colors ${
                    isSelected
                      ? 'bg-gold-500/15 text-gold-300 font-bold'
                      : 'text-zinc-300 hover:bg-zinc-800/80 hover:text-white font-medium'
                  }`}
                >
                  <span className="truncate flex items-center gap-1.5 min-w-0">
                    {opt.isFavorite && (
                      <Star className="w-3 h-3 text-gold-400 fill-gold-400 shrink-0" />
                    )}
                    <span className="truncate">{opt.label}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {opt.badge && (
                      <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-[9px] font-bold text-zinc-400">
                        {opt.badge}
                      </span>
                    )}
                    {isSelected && <Check className="w-3.5 h-3.5 text-gold-400 shrink-0" />}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
