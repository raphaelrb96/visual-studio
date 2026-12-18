import Link from 'next/link';
import { Cpu, Wallet, BookOpen, Users, Activity, Layers, Flag } from 'lucide-react';

const MODULES = [
  {
    title: 'IA & Custos (Gemini)',
    description: 'Análise de tokens, latência, extrato de custos USD/BRL, logs e catálogo de modelos.',
    href: '/admin/ia/analise',
    icon: Cpu,
    status: 'Fase 2',
  },
  {
    title: 'Controle de Caixa',
    description: 'Regime de caixa real, entradas, saídas, DRE SaaS e livro-caixa auditável.',
    href: '/admin/financeiro/controle-de-caixa',
    icon: Wallet,
    status: 'Fase 3',
  },
  {
    title: 'Data Ledger',
    description: 'Livro-razão append-only para auditoria pública e extrato de créditos de usuários.',
    href: '/admin/ledger',
    icon: BookOpen,
    status: 'Core Ativo',
  },
  {
    title: 'Usuários & Planos',
    description: 'Diretório de contas, marcas, créditos e gestão de assinaturas.',
    href: '/admin/users',
    icon: Users,
    status: 'Fase 4',
  },
  {
    title: 'Jobs & Workers',
    description: 'Monitoramento da fila de renderização FFmpeg/HyperFrames e retentativas.',
    href: '/admin/jobs',
    icon: Activity,
    status: 'Fase 4',
  },
  {
    title: 'Catálogo v4.0',
    description: 'Curadoria de efeitos, estilos visuais, modelos de vídeo e áudios globais.',
    href: '/admin/catalog',
    icon: Layers,
    status: 'Fase 4',
  },
  {
    title: 'Feature Flags',
    description: 'Controle dinâmico de provedores, motores de render e modo manutenção.',
    href: '/admin/flags',
    icon: Flag,
    status: 'Fase 5',
  },
];

export default function AdminOverviewPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-100">
          Video Turbo — Central Administrativa
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          Backoffice operacional para governança de IA, controladoria financeira, ledger imutável e infraestrutura.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {MODULES.map((mod) => {
          const Icon = mod.icon;
          return (
            <Link
              key={mod.href}
              href={mod.href}
              className="group rounded-xl border border-zinc-800 bg-zinc-900/70 p-5 hover:border-emerald-500/40 hover:bg-zinc-900 transition-all"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-lg bg-zinc-800 group-hover:bg-emerald-500/15 flex items-center justify-center text-zinc-300 group-hover:text-emerald-400 transition-colors">
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-zinc-800 text-zinc-300">
                  {mod.status}
                </span>
              </div>
              <h2 className="text-base font-semibold text-zinc-100 group-hover:text-emerald-300 transition-colors">
                {mod.title}
              </h2>
              <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">{mod.description}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
