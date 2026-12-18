'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/admin/ia/analise', label: 'Análise & Métricas' },
  { href: '/admin/ia/extrato', label: 'Extrato Histórico' },
  { href: '/admin/ia/logs', label: 'Registros de Uso (Logs)' },
  { href: '/admin/ia/modelos', label: 'Catálogo de Modelos' },
  { href: '/admin/ia/integracoes', label: 'Integrações & Chaves' },
];

export function AiModuleNav() {
  const pathname = usePathname();
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800 pb-4 mb-6">
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
              active
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'bg-zinc-900 text-zinc-400 hover:text-zinc-100 border border-zinc-800'
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
