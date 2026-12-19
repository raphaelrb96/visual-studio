'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/admin/ia/analise', label: 'Análise & Métricas' },
  { href: '/admin/ia/extrato', label: 'Extrato Histórico' },
  { href: '/admin/ia/logs', label: 'Registros de Uso (Logs)' },
  { href: '/admin/ia/modelos', label: 'Catálogo de Modelos' },
];

export function AiModuleNav() {
  const pathname = usePathname();
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800/80 pb-4 mb-6">
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
              active
                ? 'bg-gradient-to-r from-gold-600/20 to-gold-500/10 text-gold-300 border border-gold-500/30 shadow-inner'
                : 'bg-[#111111]/80 text-zinc-400 hover:text-zinc-100 border border-zinc-800/80 hover:border-gold-500/30'
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
