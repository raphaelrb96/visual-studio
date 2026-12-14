'use client';

import React, { useEffect, useState } from 'react';
import { Search, Star, Loader2, X } from 'lucide-react';
import type { InstalledSkill } from '@/app/api/studio/skills/route';

export default function SkillsPage() {
  const [skills, setSkills] = useState<InstalledSkill[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('Todas');
  const [compact, setCompact] = useState(false);
  const [selectedSkill, setSelectedSkill] = useState<InstalledSkill | null>(null);

  useEffect(() => {
    fetch('/api/studio/skills')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.skills)) setSkills(data.skills);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const categories = [
    'Todas',
    '★ Principais',
    ...Array.from(new Set(skills.map((s) => s.category))),
  ];

  const filtered = skills.filter((s) => {
    const matchesSearch = `${s.title_pt} ${s.name} ${s.description}`
      .toLowerCase()
      .includes(search.toLowerCase());
    if (!matchesSearch) return false;
    if (activeCategory === 'Todas') return true;
    if (activeCategory === '★ Principais') return s.starred;
    return s.category === activeCategory;
  });

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-black text-white tracking-tight">Minhas Skills</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-900 border border-slate-800 text-xs font-bold text-slate-300">
              {skills.length}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            As skills marcadas com ★ são as mais importantes no dia a dia para criar e revisar seus vídeos.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative w-56">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar skill..."
              className="w-full bg-[#0c111e] border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-500"
            />
          </div>
          <div className="flex rounded-xl bg-slate-900 border border-slate-800 p-0.5 text-[11px] font-bold">
            <button
              onClick={() => setCompact(false)}
              className={`px-2.5 py-1 rounded-lg ${!compact ? 'bg-slate-800 text-white' : 'text-slate-400'}`}
            >
              Galeria
            </button>
            <button
              onClick={() => setCompact(true)}
              className={`px-2.5 py-1 rounded-lg ${compact ? 'bg-slate-800 text-white' : 'text-slate-400'}`}
            >
              Compacta
            </button>
          </div>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => {
          const isActive = activeCategory === cat;
          const count =
            cat === 'Todas'
              ? skills.length
              : cat === '★ Principais'
              ? skills.filter((s) => s.starred).length
              : skills.filter((s) => s.category === cat).length;

          return (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 ${
                isActive
                  ? 'bg-white text-slate-950'
                  : 'bg-[#0c111e] text-slate-300 border border-slate-800 hover:border-slate-600'
              }`}
            >
              <span>{cat}</span>
              <span className={`text-[10px] ${isActive ? 'text-slate-600' : 'text-slate-500'}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 gap-3 text-slate-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
          <span>Lendo skills instaladas...</span>
        </div>
      ) : (
        <div
          className={`grid gap-4 ${
            compact
              ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
          }`}
        >
          {filtered.map((skill) => (
            <div
              key={skill.id}
              onClick={() => setSelectedSkill(skill)}
              className={`p-5 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between gap-4 ${
                skill.starred
                  ? 'bg-gradient-to-b from-amber-950/20 to-[#0c111e] border-amber-500/40 hover:border-amber-400'
                  : 'bg-[#0c111e] border-slate-800 hover:border-slate-600'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold text-slate-400">{skill.category}</span>
                  {skill.starred ? (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 text-[10px] font-bold inline-flex items-center gap-1">
                      <Star className="w-2.5 h-2.5 fill-current" />
                      Principal
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-slate-900 border border-slate-800 text-slate-400 text-[10px] font-mono">
                      {skill.scope}
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="text-sm font-extrabold text-white">{skill.title_pt}</h2>
                  <p className="text-[11px] font-mono text-slate-500">{skill.name}</p>
                </div>

                {!compact && (
                  <p className="text-xs text-slate-400 leading-relaxed line-clamp-3">
                    {skill.description}
                  </p>
                )}
              </div>

              <span className="text-[11px] font-bold text-slate-400 hover:text-cyan-300">
                Ver detalhes →
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Skill Details Modal */}
      {selectedSkill && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedSkill(null)}
        >
          <div
            className="bg-[#0c111e] border border-slate-700 rounded-3xl max-w-2xl w-full max-h-[82vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
              <div>
                <h3 className="text-base font-black text-white">{selectedSkill.title_pt}</h3>
                <p className="text-xs font-mono text-cyan-400">/{selectedSkill.name}</p>
              </div>
              <button
                onClick={() => setSelectedSkill(null)}
                className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              <p className="text-xs text-slate-300 leading-relaxed">{selectedSkill.description}</p>
              <pre className="p-4 rounded-xl bg-black/60 border border-slate-800 text-[11px] font-mono text-slate-300 whitespace-pre-wrap leading-relaxed">
                {selectedSkill.body}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
