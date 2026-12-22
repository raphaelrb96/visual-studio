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
  KeyRound,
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

  // Gemini BYOK (Multi-Tenant User API Key)
  const [byokInput, setByokInput] = useState('');
  const [byokMasked, setByokMasked] = useState<string | null>(null);
  const [byokSaving, setByokSaving] = useState(false);
  const [byokSaved, setByokSaved] = useState(false);

  // VideoTurbo Public API Keys (vt_live_...)
  const [apiKeys, setApiKeys] = useState<Array<{ id: string; label: string; prefix: string; createdAtIso: string }>>([]);
  const [newKeyLabel, setNewKeyLabel] = useState('');
  const [createdRawKey, setCreatedRawKey] = useState<string | null>(null);
  const [apiKeyBusy, setApiKeyBusy] = useState(false);

  const loadApiKeys = async (uid: string) => {
    const r = await fetch(`/api/user/api-keys?uid=${encodeURIComponent(uid)}`);
    if (r.ok) {
      const json = await r.json();
      setApiKeys(json.keys || []);
    }
  };

  useEffect(() => {
    if (!user?.uid) return;
    loadApiKeys(user.uid).catch(() => {});
    fetch(`/api/user/byok?uid=${encodeURIComponent(user.uid)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.maskedKey) setByokMasked(data.maskedKey);
      })
      .catch(() => {});
  }, [user?.uid]);

  const handleSaveByok = async (clear = false) => {
    if (!user?.uid) return;
    setByokSaving(true);
    try {
      const res = await fetch('/api/user/byok', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: user.uid,
          geminiApiKey: clear ? '' : byokInput.trim(),
        }),
      });
      if (res.ok) {
        const json = await res.json();
        setByokMasked(json.maskedKey || null);
        setByokInput('');
        setByokSaved(true);
        setTimeout(() => setByokSaved(false), 2500);
      }
    } finally {
      setByokSaving(false);
    }
  };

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
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold-500/10 border border-gold-500/20 text-gold-300 text-xs font-bold mb-2">
          <Settings className="w-3.5 h-3.5" />
          <span>Predefinições do VideoTurbo</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
          Configurações Padrão
        </h1>
        <p className="text-xs text-zinc-400 mt-1">
          Defina suas preferências favoritas para que todo novo vídeo já comece preenchido do jeito que você gosta.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-[#0a0a0a] border border-gold-500/40 text-gold-200 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 text-gold-400" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-3 py-16 text-zinc-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-gold-400" />
          <span>Carregando suas predefinições...</span>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          {/* Marca Padrão */}
          <div className="p-6 rounded-2xl bg-[#0a0a0a] border border-zinc-800 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-gold-500/15 text-gold-400">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-white">Marca Padrão</h2>
                <p className="text-xs text-zinc-400">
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
          <div className="p-6 rounded-2xl bg-[#0a0a0a] border border-zinc-800 space-y-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-gold-500/15 text-gold-400">
                <Sliders className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-white">Formato e Ritmo Padrão</h2>
                <p className="text-xs text-zinc-400">
                  Proporção da tela, tempo médio e velocidade dos cortes
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-zinc-300 block">Formato do Vídeo</label>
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
                <label className="text-xs font-bold text-zinc-300 block">Ritmo dos Cortes</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Calmo', 'Dinâmico', 'Frenético'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setPrefs({ ...prefs, defaultPacing: r })}
                      className={`py-2 rounded-xl text-xs font-bold transition-all ${
                        prefs.defaultPacing === r
                          ? 'bg-gold-600 text-black'
                          : 'bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-zinc-300 block">Duração Padrão</label>
              <div className="flex flex-wrap gap-2">
                {DURATION_OPTIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setPrefs({ ...prefs, defaultDurationSec: sec })}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold ${
                      prefs.defaultDurationSec === sec
                        ? 'bg-gold-600 text-black'
                        : 'bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {sec} segundos
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Narração e Extras */}
          <div className="p-6 rounded-2xl bg-[#0a0a0a] border border-zinc-800 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-gold-500/15 text-gold-400">
                <Mic className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-white">Narração e Acabamento</h2>
                <p className="text-xs text-zinc-400">Voz favorita, legendas e cartela final</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-zinc-300 block">Voz Padrão</label>
              <Select
                value={prefs.defaultVoice}
                onChange={(val) => setPrefs({ ...prefs, defaultVoice: val })}
                options={VOICE_OPTIONS.map((v) => ({ value: v, label: v }))}
                className="w-full"
              />
            </div>

            <div className="space-y-2.5 pt-2">
              <label className="flex items-center gap-2.5 text-xs text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.autoSubtitles}
                  onChange={(e) => setPrefs({ ...prefs, autoSubtitles: e.target.checked })}
                  className="rounded accent-gold-500"
                />
                <span>Ativar legendas sincronizadas automaticamente nos novos vídeos</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.autoEndCard}
                  onChange={(e) => setPrefs({ ...prefs, autoEndCard: e.target.checked })}
                  className="rounded accent-gold-500"
                />
                <span>Incluir cartela final com logo e chamada para ação por padrão</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 hover:brightness-110 disabled:opacity-50 text-black font-bold text-sm flex items-center gap-2 shadow-lg shadow-gold-600/25"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : saved ? (
                <Check className="w-4 h-4 text-gold-200" />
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
        <div className="p-6 rounded-2xl bg-gradient-to-r from-[#0a0a0a] via-[#0a0a0a] to-[#050505] border border-gold-500/30 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-gold-500/15 text-gold-400 shrink-0">
                <Terminal className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-white">
                  Ambiente Local (video-turbo-bootstrap/v1)
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Copie o JSON de inicialização para instalar <code>AGENTS.md</code>, skills, scripts e style packs em uma máquina zerada.
                </p>
              </div>
            </div>

            {localStudioVersion ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gold-500/15 border border-gold-500/40 text-xs font-bold text-gold-300 shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Ambiente Local Pronto (v{localStudioVersion})
              </span>
            ) : (
              <span className="px-3 py-1.5 rounded-full bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-300 shrink-0">
                Aguardando Inicialização
              </span>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={bootBusy}
              onClick={handleCopyBootstrapJson}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black text-xs font-bold flex items-center gap-2 shadow-lg hover:opacity-95 disabled:opacity-50"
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

      {/* Gemini API Key (BYOK — Multi-Tenant) */}
      {user?.uid && (
        <div className="glass-panel rounded-2xl p-6 space-y-4 border border-gold-500/25">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center shrink-0">
                <KeyRound className="w-4 h-4 text-gold-400" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-white">
                  Sua Chave Gemini API (BYOK · Geração 100% na Nuvem)
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Cadastre sua própria API Key do Google AI Studio para rodar o perfil <code>gemini_byok</code> sem usar a chave da plataforma.
                </p>
              </div>
            </div>
            {byokMasked ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-xs font-mono text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Ativa: {byokMasked}
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-xs text-zinc-400">
                Não configurada
              </span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="password"
              value={byokInput}
              onChange={(e) => setByokInput(e.target.value)}
              placeholder="Cole sua Gemini API Key (AIza...)"
              className="flex-1 rounded-xl bg-zinc-950 border border-zinc-800 px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-gold-500/50"
            />
            <button
              type="button"
              disabled={byokSaving || !byokInput.trim()}
              onClick={() => handleSaveByok(false)}
              className="px-4 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-black text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {byokSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : byokSaved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
              {byokSaved ? 'Chave Salva!' : 'Salvar Chave'}
            </button>
            {byokMasked && (
              <button
                type="button"
                disabled={byokSaving}
                onClick={() => handleSaveByok(true)}
                className="px-3.5 py-2.5 rounded-xl bg-zinc-900 hover:bg-rose-500/20 text-zinc-300 hover:text-rose-300 border border-zinc-800 text-xs font-semibold"
              >
                Remover
              </button>
            )}
          </div>
        </div>
      )}

      {/* Chaves da API VideoTurbo (vt_live_...) */}
      {user?.uid && (
        <div className="glass-panel rounded-2xl p-6 space-y-4 border border-zinc-800">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h2 className="text-sm font-extrabold text-white">
                Chaves da API VideoTurbo (<code>vt_live_...</code>)
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Gere chaves para integrar sistemas externos via <code>/api/v1/*</code> (veja a documentação pública em <code>/api-docs</code>).
              </p>
            </div>
          </div>

          {createdRawKey && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35 space-y-1.5">
              <p className="text-[11px] font-bold text-emerald-300">
                Copie agora — esta chave não será exibida novamente:
              </p>
              <div className="flex items-center justify-between gap-2">
                <code className="text-xs font-mono text-white break-all">{createdRawKey}</code>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(createdRawKey)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500 text-black text-[11px] font-bold shrink-0"
                >
                  Copiar
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newKeyLabel}
              onChange={(e) => setNewKeyLabel(e.target.value)}
              placeholder="Nome da chave (ex.: Integração Loja)"
              className="flex-1 rounded-xl bg-zinc-950 border border-zinc-800 px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-gold-500/50"
            />
            <button
              type="button"
              disabled={apiKeyBusy}
              onClick={async () => {
                if (!user?.uid) return;
                setApiKeyBusy(true);
                try {
                  const res = await fetch('/api/user/api-keys', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ uid: user.uid, label: newKeyLabel || 'Chave Principal' }),
                  });
                  if (res.ok) {
                    const json = await res.json();
                    setCreatedRawKey(json.apiKey || null);
                    setNewKeyLabel('');
                    await loadApiKeys(user.uid);
                  }
                } finally {
                  setApiKeyBusy(false);
                }
              }}
              className="px-4 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-black text-xs font-bold disabled:opacity-50"
            >
              {apiKeyBusy ? 'Gerando...' : 'Gerar Nova Chave'}
            </button>
          </div>

          {apiKeys.length > 0 && (
            <div className="space-y-2">
              {apiKeys.map((k) => (
                <div
                  key={k.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-white truncate">{k.label}</p>
                    <p className="text-[11px] font-mono text-zinc-400">{k.prefix}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!user?.uid) return;
                      await fetch(`/api/user/api-keys?id=${encodeURIComponent(k.id)}&uid=${encodeURIComponent(user.uid)}`, {
                        method: 'DELETE',
                      });
                      await loadApiKeys(user.uid);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 border border-zinc-800 text-[11px] font-semibold"
                  >
                    Revogar
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
