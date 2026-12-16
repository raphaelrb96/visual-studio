'use client';

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#050505] p-8 text-center">
      <h1 className="text-4xl font-bold text-gold-400 mb-4">Erro inesperado</h1>
      <p className="text-lg text-zinc-400 mb-6">Algo deu errado. Por favor, tente novamente.</p>
      <button
        onClick={() => reset()}
        className="px-5 py-2.5 bg-gradient-to-r from-gold-500 to-gold-600 text-black font-bold rounded-xl hover:from-gold-400 hover:to-gold-500 transition shadow-lg shadow-gold-500/20"
      >
        Tentar novamente
      </button>
    </div>
  );
}
