'use client';

import React, { useEffect, useState } from 'react';
import {
  Settings,
  Save,
  Check,
  Loader2,
  Sliders,
  Mic,
  Building2,
  AlertCircle,
  Terminal,
  Copy,
  CheckCircle2,
} from 'lucide-react';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/app/lib/firebase';
import { useAuth } from '@/app/lib/AuthContext';
import {
  DEFAULT_USER_PREFERENCES,
  UserPreferences,
  getUserPreferences,
  saveUserPreferences,
} from '@/app/lib/videoturbo-db';
import { subscribeUserBrands, UserBrandKit } from '@/lib/brands-db';
import Select from '@/components/ui/Select';

const VOICE_OPTIONS = [
  'Masculina firme (Antonio)',
  'Feminina natural (Francisca)',
  'Feminina dinâmica (Thalita)',
  'Masculina jovem (Nicolau)',
];

const DURATION_OPTIONS = [15, 20, 30, 45, 60];

export default function SettingsPage() {
  const { user } = useAuth();
  const userId = user?.uid || 'public_workspace';
  const [brands, setBrands] = useState<UserBrandKit[]>([]);
  const [localStudioVersion, setLocalStudioVersion] = useState<string | null>(null);
  const [copiedBootstrap, setCopiedBootstrap] = useState(false);
  const [bootBusy, setBootBusy] = useState(false);

  useEffect(() => {
    if (!user?.uid) return;
    const unsubBrands = subscribeUserBrands(user.uid, setBrands);
    const unsubUser = onSnapshot(doc(db, 'users', user.uid), (snap: { exists: () => boolean; data: () => Record<string, unknown> }) => {
      if (snap.exists()) {
        const d = snap.data();
        setLocalStudioVersion(d.localStudioVersion ? String(d.localStudioVersion) : null);
      }
    });
    return () => {
      unsubBrands();
      unsubUser();
    };
  }, [user?.uid]);

  const handleCopyBootstrapJson = async () => {
    if (!user?.uid) return;
    setBootBusy(true);
    try {
      const bootstrapToken = `vt_boot_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      await setDoc(
        doc(db, 'users', user.uid),
        { bootstrapToken, updatedAt: serverTimestamp() },
        { merge: true }
      );
      const origin =
        typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
      const payload = {
        protocol: 'video-turbo-bootstrap/v1',
        action: 'initialize_studio_environment',
        version: '2.0.0',
        auth: {
          uid: user.uid,
          bootstrapToken,
        },
        endpoints: {
          manifest: `${origin}/api/studio/bootstrap?uid=${encodeURIComponent(user.uid)}&token=${encodeURIComponent(bootstrapToken)}`,
          ack: `${origin}/api/studio/bootstrap/ack`,
        },
        instruction:
          'Autentique via auth.bootstrapToken, baixe o manifesto em endpoints.manifest, execute o preflight de CLIs/NPMs, grave AGENTS.md, scripts, skills e style packs nos seus localPath exatos e reporte conclusão em endpoints.ack.',
      };
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopiedBootstrap(true);
      setTimeout(() => setCopiedBootstrap(false), 3000);
    } finally {
      setBootBusy(false);
    }
  };

  const [prefs, setPrefs] = useState<UserPreferences>({
    userId,
    ...DEFAULT_USER_PREFERENCES,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    getUserPreferences(userId)
      .then((data) => setPrefs(data))
      .catch(() => setPrefs({ userId, ...DEFAULT_USER_PREFERENCES }))
      .finally(() => setLoading(false));
  }, [userId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await saveUserPreferences({ ...prefs, userId });
      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
    } catch (err) {
      console.error('Erro ao salvar preferências:', err);
      setError('Não foi possível salvar no Firestore. Verifique as regras de permissão do banco.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 md:p-10 max-w-4xl mx-auto space-y-7">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-cyan-300 text-xs font-bold mb-2">
          <Settings className="w-3.5 h-3.5" />
          <span>Predefinições do VideoTurbo</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
          Configurações Padrão
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Defina suas preferências favoritas para que todo novo vídeo já comece preenchido do jeito que você gosta.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-amber-950/30 border border-amber-500/40 text-amber-200 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-3 py-16 text-slate-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
          <span>Carregando suas predefinições...</span>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          {/* Marca Padrão */}
          <div className="p-6 rounded-2xl bg-[#0c111e] border border-slate-800 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-cyan-500/15 text-cyan-400">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-white">Marca Padrão</h2>
                <p className="text-xs text-slate-400">
                  Escolha qual empresa já vem selecionada ao abrir o Gerador de Prompt
                </p>
              </div>
            </div>

            <Select
              value={prefs.defaultBrandId}
              onChange={(val) => setPrefs({ ...prefs, defaultBrandId: val })}
              options={[
                { value: '', label: 'Escolher na hora (nenhuma fixa)' },
                ...brands.map((b) => ({
                  value: b.id,
                  label: `${b.name}${b.segment ? ` — ${b.segment}` : ''}`,
                })),
              ]}
              className="w-full"
            />
          </div>

          {/* Formato, Duração e Ritmo */}
          <div className="p-6 rounded-2xl bg-[#0c111e] border border-slate-800 space-y-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-indigo-500/15 text-indigo-400">
                <Sliders className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-white">Formato e Ritmo Padrão</h2>
                <p className="text-xs text-slate-400">
                  Proporção da tela, tempo médio e velocidade dos cortes
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 block">Formato do Vídeo</label>
                <Select
                  value={prefs.defaultFormat}
                  onChange={(val) =>
                    setPrefs({
                      ...prefs,
                      defaultFormat: val as UserPreferences['defaultFormat'],
                    })
                  }
                  options={[
                    { value: '9:16', label: 'Vertical 9:16 (Reels, TikTok e Shorts)' },
                    { value: '16:9', label: 'Horizontal 16:9 (YouTube e Site)' },
                    { value: '1:1', label: 'Quadrado 1:1 (Feed)' },
                  ]}
                  className="w-full"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 block">Ritmo dos Cortes</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Calmo', 'Dinâmico', 'Frenético'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setPrefs({ ...prefs, defaultPacing: r })}
                      className={`py-2 rounded-xl text-xs font-bold transition-all ${
                        prefs.defaultPacing === r
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300 block">Duração Padrão</label>
              <div className="flex flex-wrap gap-2">
                {DURATION_OPTIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setPrefs({ ...prefs, defaultDurationSec: sec })}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold ${
                      prefs.defaultDurationSec === sec
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {sec} segundos
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Narração e Extras */}
          <div className="p-6 rounded-2xl bg-[#0c111e] border border-slate-800 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-400">
                <Mic className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-white">Narração e Acabamento</h2>
                <p className="text-xs text-slate-400">Voz favorita, legendas e cartela final</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300 block">Voz Padrão</label>
              <Select
                value={prefs.defaultVoice}
                onChange={(val) => setPrefs({ ...prefs, defaultVoice: val })}
                options={VOICE_OPTIONS.map((v) => ({ value: v, label: v }))}
                className="w-full"
              />
            </div>

            <div className="space-y-2.5 pt-2">
              <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.autoSubtitles}
                  onChange={(e) => setPrefs({ ...prefs, autoSubtitles: e.target.checked })}
                  className="rounded accent-indigo-500"
                />
                <span>Ativar legendas sincronizadas automaticamente nos novos vídeos</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.autoEndCard}
                  onChange={(e) => setPrefs({ ...prefs, autoEndCard: e.target.checked })}
                  className="rounded accent-indigo-500"
                />
                <span>Incluir cartela final com logo e chamada para ação por padrão</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 hover:brightness-110 disabled:opacity-50 text-white font-bold text-sm flex items-center gap-2 shadow-lg shadow-indigo-600/25"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : saved ? (
                <Check className="w-4 h-4 text-emerald-200" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{saving ? 'Salvando...' : saved ? 'Preferências Salvas!' : 'Salvar Preferências'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Inicialização de Ambiente Local (video-turbo-bootstrap/v1) */}
      {user?.uid && (
        <div className="p-6 rounded-2xl bg-gradient-to-r from-indigo-950/50 via-[#0c111e] to-cyan-950/30 border border-cyan-500/30 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-cyan-500/15 text-cyan-400 shrink-0">
                <Terminal className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-white">
                  Ambiente Local (video-turbo-bootstrap/v1)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Copie o JSON de inicialização para instalar <code>AGENTS.md</code>, skills, scripts e style packs em uma máquina zerada.
                </p>
              </div>
            </div>

            {localStudioVersion ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-xs font-bold text-emerald-300 shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Ambiente Local Pronto (v{localStudioVersion})
              </span>
            ) : (
              <span className="px-3 py-1.5 rounded-full bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300 shrink-0">
                Aguardando Inicialização
              </span>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={bootBusy}
              onClick={handleCopyBootstrapJson}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg hover:opacity-95 disabled:opacity-50"
            >
              {bootBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : copiedBootstrap ? (
                <Check className="w-4 h-4" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              {copiedBootstrap ? 'JSON de Bootstrap Copiado!' : 'Inicializar Máquina Local'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
