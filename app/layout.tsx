import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from './lib/AuthContext';

export const metadata: Metadata = {
  title: 'VideoTurbo | Estúdio de Produção de Vídeos',
  description: 'Plataforma modular de planejamento, identidade visual, biblioteca de mídias e geração de prompts para vídeos profissionais.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className="dark">
      <body className="min-h-screen bg-[#050505] text-zinc-100 antialiased selection:bg-gold-500 selection:text-black">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
