import {
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Crown,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  HardwareButton,
  HardwareChassisCard,
  HardwareFrame,
} from '@/components/landing/HardwareUI';
import { VslCinemaPlayer } from '@/components/landing/VslCinemaPlayer';
import { GoldMetallicText, HardwareShell } from '@/components/landing/HardwareShell';

export default function AgenciaPage() {
  return (
    <HardwareShell>
      <div className="space-y-20">
        {/* 1. SPLIT HERO (ESQUERDA: COPY + BOTÃO | DIREITA: EXIBIÇÃO ANIMADA DE AGÊNCIA) */}
        <HardwareFrame accent="gold" className="px-6 py-10 sm:px-10 sm:py-14 shadow-[0_24px_80px_rgba(0,0,0,0.8)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-6 text-left">
              <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-gold-400">
                AGÊNCIA VÍDEO TURBO // RECORRÊNCIA MENSAL
              </div>

              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.08]">
                Vídeos prontos todo mês para sua empresa{' '}
                <GoldMetallicText>vender todos os dias</GoldMetallicText>
              </h1>

              <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
                Você preenche suas preferências, agenda a data de entrega e recebe seus vídeos finalizados com qualidade de estúdio — sem contratar equipe fixa.
              </p>

              <div className="pt-2">
                <HardwareButton href="/register?intent=corporate&mode=agency" variant="gold">
                  <span>Ativar Plano</span>
                  <ArrowRight className="w-4 h-4" />
                </HardwareButton>
              </div>
            </div>

            <div className="lg:col-span-6">
              <VslCinemaPlayer
                src="/videos/hero/vsl-agencia.mp4"
                title="VSL // AGÊNCIA VÍDEO TURBO"
                aspect="16:9"
                fallbackTag="MICRO-VSL // AGÊNCIA"
                fallbackHeadline="Vídeos prontos todo mês para sua empresa vender todos os dias."
              />
            </div>
          </div>
        </HardwareFrame>

        {/* 2. COMPARATIVO DE VALOR COM CHASSIS */}
        <section className="space-y-8 pt-6 border-t border-zinc-800/70">
          <div className="text-center">
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-zinc-500">
              COMPARATIVO DE VALOR
            </span>
            <h2 className="text-2xl sm:text-4xl font-bold text-white mt-2">
              Economia real frente ao{' '}
              <GoldMetallicText>modelo tradicional</GoldMetallicText>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <HardwareChassisCard variant="silver">
              <div className="space-y-3">
                <span className="font-mono text-xs uppercase tracking-wider text-zinc-400">
                  Editor CLT + Encargos
                </span>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl sm:text-4xl font-mono font-black text-white">R$ 4.500</span>
                  <span className="font-mono text-sm text-zinc-400">/mês</span>
                </div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-500 pt-2 border-t border-zinc-800">
                  SALÁRIO + IMPOSTOS + GESTÃO DE PRAZOS
                </p>
              </div>
            </HardwareChassisCard>

            <HardwareChassisCard variant="gold">
              <div className="space-y-3">
                <span className="font-mono text-xs uppercase tracking-wider text-gold-300">
                  Agência Vídeo Turbo
                </span>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl sm:text-4xl font-mono font-black text-gold-400">R$ 997</span>
                  <span className="font-mono text-sm text-gold-300/80">/mês</span>
                </div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-gold-400/90 pt-2 border-t border-gold-500/20">
                  EFICIÊNCIA // 4.5X MAIS ECONÔMICO
                </p>
              </div>
            </HardwareChassisCard>
          </div>
        </section>

        {/* 3. BENEFÍCIOS & VANTAGENS */}
        <section className="pt-6 border-t border-zinc-800/70 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: Calendar, code: '01', title: 'Entrega Agendada', desc: 'Você define as datas do mês e recebe no prazo.' },
            { icon: TrendingUp, code: '02', title: 'Foco em Vendas', desc: 'Roteiros e edição feitos para converter em anúncios.' },
            { icon: Crown, code: '03', title: 'Sua Marca', desc: 'Cores, fontes e posicionamento da sua empresa.' },
            { icon: ShieldCheck, code: '04', title: 'Sem Fidelidade', desc: 'Cancele ou ajuste seu pacote quando quiser.' },
          ].map((b) => (
            <div key={b.code} className="p-5 rounded-xl bg-[#0a0a0d]/90 border border-zinc-800/90 space-y-3 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] text-gold-400">MOD_{b.code}</span>
                <b.icon className="w-4 h-4 text-zinc-300" />
              </div>
              <h3 className="text-base font-bold text-white">{b.title}</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">{b.desc}</p>
            </div>
          ))}
        </section>

        {/* 4. PLANOS MENSAIS */}
        <section className="space-y-8 pt-6 border-t border-zinc-800/70">
          <div className="text-center">
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-gold-400">
              PLANOS DE RECORRÊNCIA
            </span>
            <h2 className="text-2xl sm:text-4xl font-bold text-white mt-2">
              Escolha sua <GoldMetallicText>escala de produção</GoldMetallicText>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <HardwareChassisCard variant="silver">
              <div className="flex flex-col justify-between h-full">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">PLANO 01</span>
                  <h3 className="text-xl font-bold text-white mt-1">Empresa Essencial</h3>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="text-4xl font-mono font-black text-white">R$ 997</span>
                    <span className="text-xs font-mono text-zinc-400">/mês</span>
                  </div>
                  <ul className="mt-6 space-y-2.5 text-sm text-zinc-300">
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-gold-400" /> 4 vídeos prontos por mês</li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-gold-400" /> Formulário de preferências + agenda</li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-gold-400" /> Entrega em 9:16 e 16:9</li>
                  </ul>
                </div>
                <div className="mt-8">
                  <HardwareButton href="/register?intent=corporate&mode=agency&plan=essential" variant="silver" className="w-full">
                    Contratar Essencial
                  </HardwareButton>
                </div>
              </div>
            </HardwareChassisCard>

            <HardwareChassisCard variant="gold">
              <div className="flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-gold-400">PLANO 02 // DESTAQUE</span>
                    <Clock className="w-4 h-4 text-gold-400" />
                  </div>
                  <h3 className="text-xl font-bold text-white mt-1">Empresa Growth</h3>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="text-4xl font-mono font-black text-gold-400">R$ 1.897</span>
                    <span className="text-xs font-mono text-gold-300/80">/mês</span>
                  </div>
                  <ul className="mt-6 space-y-2.5 text-sm text-zinc-200">
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-gold-400" /> 10 vídeos prontos por mês</li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-gold-400" /> Prioridade na agenda de entregas</li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-gold-400" /> Variações de gancho para testes A/B</li>
                  </ul>
                </div>
                <div className="mt-8">
                  <HardwareButton href="/register?intent=corporate&mode=agency&plan=growth" variant="gold" className="w-full">
                    Contratar Growth
                  </HardwareButton>
                </div>
              </div>
            </HardwareChassisCard>
          </div>
        </section>

        {/* 5. FAQ */}
        <section className="space-y-3 pt-6 border-t border-zinc-800/70">
          <h2 className="text-xl font-bold text-white font-mono uppercase tracking-wider mb-5">
            FAQ // Dúvidas Frequentes
          </h2>
          {[
            { q: 'Como envio as preferências do meu vídeo?', a: 'Logo após ativar o plano, você preenche um formulário rápido com objetivo, referências e escolhe a data exata de entrega.' },
            { q: 'Posso solicitar ajustes?', a: 'Sim. Cada vídeo conta com rodada de revisão para sair exatamente como você deseja.' },
            { q: 'Existe multa de cancelamento?', a: 'Não. A recorrência é mensal e pode ser pausada ou cancelada a qualquer momento.' },
          ].map((faq) => (
            <div key={faq.q} className="p-5 rounded-xl bg-[#0a0a0d]/90 border border-zinc-800/90 backdrop-blur-sm">
              <h3 className="text-sm sm:text-base font-bold text-white">{faq.q}</h3>
              <p className="text-xs sm:text-sm text-zinc-400 mt-1.5 leading-relaxed">{faq.a}</p>
            </div>
          ))}
        </section>
      </div>
    </HardwareShell>
  );
}
