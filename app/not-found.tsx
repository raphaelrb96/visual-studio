export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#050505] p-8 text-center">
      <h1 className="text-4xl font-bold text-zinc-100 mb-4">Página não encontrada</h1>
      <p className="text-lg text-zinc-400 mb-6">Desculpe, o caminho que você tentou acessar não existe.</p>
      <a href="/" className="px-5 py-2.5 bg-gradient-to-r from-gold-500 to-gold-600 text-black font-bold rounded-xl hover:from-gold-400 hover:to-gold-500 transition shadow-lg shadow-gold-500/20">
        Voltar à Home
      </a>
    </div>
  );
}
