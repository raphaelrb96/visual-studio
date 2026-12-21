import {
  ArrowRight,
  Check,
  Gift,
  Heart,
  Share2,
  Smile,
} from 'lucide-react';
import {
  HardwareButton,
  HardwareChassisCard,
  HardwareFrame,
} from '@/components/landing/HardwareUI';
import { VslCinemaPlayer } from '@/components/landing/VslCinemaPlayer';
import { GoldMetallicText, HardwareShell } from '@/components/landing/HardwareShell';

export default function PessoalPage() {
  return (
    <HardwareShell>
      <div className="space-y-20">
        {/* 1. SPLIT HERO (ESQUERDA: COPY + BOTÃO | DIREITA: SMARTPHONE 9:16 HOMENAGEM ANIMADA) */}
        <HardwareFrame accent="gold" className="px-6 py-10 sm:px-10 sm:py-14 shadow-[0_24px_80px_rgba(0,0,0,0.8)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6 text-left">
              <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-gold-400">
                VÍDEO TURBO PESSOAL // PAGAMENTO ÚNICO
              </div>

              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.08]">
                Surpreenda quem você ama com um{' '}
                <GoldMetallicText>vídeo inesquecível</GoldMetallicText>
              </h1>

              <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-xl">
                Homenagens de aniversário, família e personagens mandando parabéns com o nome da pessoa — sem mensalidade e pronto em minutos para enviar no WhatsApp.
              </p>

              <div className="pt-2">
                <HardwareButton href="/register?intent=personal&mode=package" variant="gold">
                  <Gift className="w-4 h-4" />
                  <span>Criar Minha Homenagem</span>
                  <ArrowRight className="w-4 h-4" />
                </HardwareButton>
              </div>
            </div>

            <div className="lg:col-span-5">
              <VslCinemaPlayer
                src="/videos/hero/vsl-pessoal.mp4"
                title="VSL // USO PESSOAL"
                aspect="9:16"
                fallbackTag="MICRO-VSL // HOMENAGEM"
                fallbackHeadline="Surpreenda quem você ama com um vídeo inesquecível."
              />
            </div>
          </div>
        </HardwareFrame>

        {/* 2. ANCORAGEM DE PRESENTE COM CHASSIS */}
        <section className="space-y-8 pt-6 border-t border-zinc-800/70">
          <div className="text-center">
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-zinc-500">
              PRESENTE ÚNICO
            </span>
            <h2 className="text-2xl sm:text-4xl font-bold text-white mt-2">
              Uma lembrança que{' '}
              <GoldMetallicText>fica para sempre</GoldMetallicText>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <HardwareChassisCard variant="silver">
              <div className="space-y-3">
                <span className="font-mono text-xs uppercase tracking-wider text-zinc-400">
                  Presente Comum
                </span>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl sm:text-4xl font-mono font-black text-white">R$ 120+</span>
                </div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-500 pt-2 border-t border-zinc-800">
                  LEMBRANÇA GENÉRICA SEM PERSONALIZAÇÃO
                </p>
              </div>
            </HardwareChassisCard>

            <HardwareChassisCard variant="gold">
              <div className="space-y-3">
                <span className="font-mono text-xs uppercase tracking-wider text-gold-300">
                  Pacote Vídeo Turbo Pessoal
                </span>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl sm:text-4xl font-mono font-black text-gold-400">R$ 39</span>
                  <span className="font-mono text-xs text-gold-300/80">pagamento único</span>
                </div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-gold-400/90 pt-2 border-t border-gold-500/20">
                  SEM MENSALIDADE // EMOÇÃO GARANTIDA
                </p>
              </div>
            </HardwareChassisCard>
          </div>
        </section>

        {/* 3. OCASIÕES */}
        <section className="pt-6 border-t border-zinc-800/70 grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { icon: Heart, title: 'Aniversários & Família', desc: 'Chame a pessoa pelo nome com música emocionante e mensagem exclusiva.' },
            { icon: Smile, title: 'Personagens Animados', desc: 'Personagens divertidos mandando abraços, parabéns e recados especiais.' },
            { icon: Share2, title: 'Pronto para WhatsApp', desc: 'Baixe direto no celular em alta definição e compartilhe com todos.' },
          ].map((item) => (
            <div key={item.title} className="p-6 rounded-xl bg-[#0a0a0d]/90 border border-zinc-800/90 space-y-2.5 backdrop-blur-sm">
              <item.icon className="w-5 h-5 text-gold-400" />
              <h3 className="text-base font-bold text-white">{item.title}</h3>
              <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </section>

        {/* 4. PACOTES ÚNICOS */}
        <section className="space-y-8 pt-6 border-t border-zinc-800/70">
          <div className="text-center">
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-gold-400">
              SEM MENSALIDADE
            </span>
            <h2 className="text-2xl sm:text-4xl font-bold text-white mt-2">
              Escolha seu <GoldMetallicText>pacote único</GoldMetallicText>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <HardwareChassisCard variant="silver">
              <div className="flex flex-col justify-between h-full">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">PACOTE 01</span>
                  <h3 className="text-xl font-bold text-white mt-1">1 Vídeo Especial</h3>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="text-4xl font-mono font-black text-white">R$ 39</span>
                    <span className="text-xs font-mono text-zinc-400">único</span>
                  </div>
                  <ul className="mt-6 space-y-2.5 text-sm text-zinc-300">
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-gold-400" /> 1 vídeo personalizado em HD</li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-gold-400" /> Escolha de personagem e tema</li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-gold-400" /> Download direto no WhatsApp</li>
                  </ul>
                </div>
                <div className="mt-8">
                  <HardwareButton href="/register?intent=personal&mode=package&plan=single" variant="silver" className="w-full">
                    Comprar 1 Vídeo
                  </HardwareButton>
                </div>
              </div>
            </HardwareChassisCard>

            <HardwareChassisCard variant="gold">
              <div className="flex flex-col justify-between h-full">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-gold-400">PACOTE 02 // MAIS VANTAJOSO</span>
                  <h3 className="text-xl font-bold text-white mt-1">Combo 3 Vídeos</h3>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="text-4xl font-mono font-black text-gold-400">R$ 79</span>
                    <span className="text-xs font-mono text-gold-300/80">único</span>
                  </div>
                  <ul className="mt-6 space-y-2.5 text-sm text-zinc-200">
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-gold-400" /> 3 vídeos personalizados em HD</li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-gold-400" /> Créditos nunca expiram</li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-gold-400" /> Todos os personagens liberados</li>
                  </ul>
                </div>
                <div className="mt-8">
                  <HardwareButton href="/register?intent=personal&mode=package&plan=combo" variant="gold" className="w-full">
                    Comprar Combo 3 Vídeos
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
            { q: 'Vou pagar alguma mensalidade depois?', a: 'Nunca! É 100% pagamento único pelo pacote escolhido.' },
            { q: 'Em quanto tempo recebo o vídeo?', a: 'Em poucos minutos após informar o nome e a mensagem.' },
            { q: 'Funciona no celular?', a: 'Sim! Você personaliza e baixa direto pelo celular para o WhatsApp.' },
          ].map((faq) => (
            <div key={faq.q} className="p-5 rounded-xl bg-[#0a0a0d]/90 border border-zinc-800/90 backdrop-blur-sm">
              <h3 className="text-sm sm:text-base font-bold text-white">{faq.q}</h3>
              <p className="text-xs sm:text-sm text-zinc-400 mt-1.5">{faq.a}</p>
            </div>
          ))}
        </section>
      </div>
    </HardwareShell>
  );
}
