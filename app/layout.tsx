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
      <body className="min-h-screen bg-[#090d16] text-slate-100 antialiased selection:bg-indigo-500 selection:text-white">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
