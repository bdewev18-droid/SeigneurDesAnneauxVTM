import React from 'react';
import { Sparkles, Award, Trash2, AlertTriangle } from 'lucide-react';
import { HeroState, HeroTemplate, StatKey } from '../types/game';
import { ROLE_CATALOG } from '../data/roles';
import { OFFICIAL_CHARACTERS } from '../data/lexiconData';
import { Language, UI_TEXT } from '../lib/i18n';

interface HeroMainCardProps {
  hero: HeroState;
  heroTemplate?: HeroTemplate;
  lang: Language;
  selectedStat: StatKey;
  onSelectStat: (stat: StatKey) => void;
  onUpdateHero: (updater: (h: HeroState) => HeroState) => void;
  canRemove: boolean;
  onRemove: () => void;
}

const STAT_CONFIG: Array<{
  key: StatKey;
  fr: string;
  en: string;
  gemBg: string;
  gemBorder: string;
  icon: string;
}> = [
  { key: 'might', fr: 'Force', en: 'Might', gemBg: '#7a2520', gemBorder: '#d96b59', icon: '📯' },
  { key: 'wisdom', fr: 'Sagesse', en: 'Wisdom', gemBg: '#4c266e', gemBorder: '#b27ae6', icon: '📜' },
  { key: 'agility', fr: 'Agilité', en: 'Agility', gemBg: '#275c2b', gemBorder: '#7ad46b', icon: '🌀' },
  { key: 'spirit', fr: 'Esprit', en: 'Spirit', gemBg: '#1c536e', gemBorder: '#63c5e6', icon: '💧' },
  { key: 'wit', fr: 'Ingéniosité', en: 'Wit', gemBg: '#7d6116', gemBorder: '#f0cf5b', icon: '✦' },
];

const RACE_FR: Record<string, string> = {
  Human: 'Homme',
  Elf: 'Elfe',
  Dwarf: 'Nain',
  Hobbit: 'Hobbit',
  Istari: 'Istari',
  Beorning: 'Beornide',
  'Half-Elf': 'Demi-Elfe',
};

export const HeroMainCard: React.FC<HeroMainCardProps> = ({
  hero,
  heroTemplate,
  lang,
  selectedStat,
  onSelectStat,
  onUpdateHero,
  canRemove,
  onRemove,
}) => {
  const ui = UI_TEXT[lang];
  const officialChar = heroTemplate?.lexiconName
    ? OFFICIAL_CHARACTERS.find((c) => c.name.toLowerCase() === heroTemplate.lexiconName!.toLowerCase())
    : undefined;

  const displayName =
    lang === 'en' ? heroTemplate?.nameEn || hero.name : heroTemplate?.name || hero.name;
  const raceEn = officialChar?.race || 'Hero';
  const raceLabel = lang === 'en' ? raceEn : RACE_FR[raceEn] || raceEn;
  const abilityText =
    lang === 'en'
      ? heroTemplate?.abilityTextEn || heroTemplate?.abilityText
      : heroTemplate?.abilityText;

  const isLastStandDamage = hero.damageCards.length >= hero.maxDamage;
  const isLastStandFear = hero.fearCards.length >= hero.maxFear;

  return (
    <div className="rounded-2xl p-2 bg-gradient-to-br from-[#4d3f2b] via-[#2b2318] to-[#1a1610] border-2 border-[#a88a50]/60 shadow-2xl space-y-2">
      {/* Main Physical Hero Card Layout (2 columns matching physical card) */}
      <div className="rounded-xl overflow-hidden bg-gradient-to-br from-[#1d2e30] via-[#182223] to-[#131918] border border-[#c4a668]/40 grid grid-cols-1 sm:grid-cols-12 gap-0">
        {/* LEFT HALF: Ornate Framed Portrait + Name Banner + Race Banner */}
        <div className="sm:col-span-5 p-2.5 flex flex-col justify-between bg-gradient-to-b from-[#2b2419] to-[#1b1711] border-b sm:border-b-0 sm:border-r border-[#a88a50]/40 relative">
          {/* Top Name Ribbon */}
          <div className="relative z-10 px-3 py-1 rounded-md bg-gradient-to-b from-[#efe4c8] to-[#d5c39b] border border-[#7d653b] shadow text-center">
            <div className="font-display text-base sm:text-lg font-extrabold text-[#241b10] tracking-wide leading-tight truncate">
              {displayName}
            </div>
          </div>

          {/* Portrait Artwork */}
          <div className="my-2 rounded-lg overflow-hidden border-2 border-[#8c7041] shadow-inner bg-stone-950 aspect-[3/4] max-h-60 mx-auto w-full">
            {heroTemplate?.portrait ? (
              <img
                src={heroTemplate.portrait}
                alt={displayName}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div
                style={{ backgroundColor: hero.color }}
                className="w-full h-full flex items-center justify-center font-display text-3xl font-bold text-white"
              >
                {hero.name.slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>

          {/* Bottom Race Ribbon */}
          <div className="px-3 py-0.5 rounded-md bg-gradient-to-b from-[#e6d9b8] to-[#cbb689] border border-[#7d653b] text-center">
            <span className="font-lore italic font-semibold text-xs text-[#2e2315]">{raceLabel}</span>
          </div>
        </div>

        {/* RIGHT HALF: 5 Stat Bars + Inspiration/Fear/Damage + Cream Parchment Ability Box */}
        <div className="sm:col-span-7 p-2.5 flex flex-col justify-between gap-2.5">
          {/* Top Section: 5 Stat Bars + Inspiration & Limits */}
          <div className="grid grid-cols-12 gap-2 items-stretch">
            {/* 5 Stat Pills */}
            <div className="col-span-7 space-y-1">
              {STAT_CONFIG.map((st) => {
                const isSelected = selectedStat === st.key;
                return (
                  <button
                    key={st.key}
                    onClick={() => onSelectStat(st.key)}
                    className={`w-full flex items-center justify-between pl-2.5 pr-1 py-0.5 rounded-full border transition text-left ${
                      isSelected
                        ? 'bg-gradient-to-r from-[#f7ecd0] to-[#e6d19e] border-amber-400 ring-2 ring-amber-400/50 shadow'
                        : 'bg-gradient-to-r from-[#e6dac0] to-[#cfc09b] border-[#78613a] hover:brightness-105'
                    }`}
                    title={`Tester ${lang === 'en' ? st.en : st.fr}`}
                  >
                    <span className="font-display text-[11px] font-bold text-[#241b10] truncate">
                      {lang === 'en' ? st.en : st.fr}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-display text-sm font-extrabold text-[#1f160c] min-w-[14px] text-center">
                        {hero.stats[st.key]}
                      </span>
                      <span
                        style={{ backgroundColor: st.gemBg, borderColor: st.gemBorder }}
                        className="w-6 h-6 rounded-full border-2 flex items-center justify-center text-[11px] shadow-inner"
                      >
                        {st.icon}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Column: Teal Inspiration Box + Fear / Damage */}
            <div className="col-span-5 flex flex-col justify-between gap-1.5">
              {/* Teal Glowing Inspiration Square */}
              <div className="flex-1 rounded-xl bg-gradient-to-b from-[#1a4347] via-[#132f33] to-[#0d2023] border-2 border-[#7fa69c]/60 p-2 flex flex-col items-center justify-between shadow-inner relative">
                <div className="text-[10px] uppercase tracking-wider text-teal-200/80 font-semibold">
                  Inspiration
                </div>
                <div className="flex items-center gap-1.5 my-0.5">
                  <button
                    onClick={() => onUpdateHero((h) => ({ ...h, inspiration: Math.max(0, h.inspiration - 1) }))}
                    className="w-5 h-5 rounded-full bg-black/45 hover:bg-black/70 text-teal-100 text-xs font-bold border border-teal-400/40"
                  >
                    -
                  </button>
                  <div className="flex flex-col items-center">
                    <Sparkles className="w-5 h-5 text-teal-200 drop-shadow-[0_0_8px_rgba(94,234,212,0.8)]" />
                    <span className="font-display text-base font-extrabold text-white leading-none mt-0.5">
                      {hero.inspiration}
                      <span className="text-[11px] text-teal-300/80">/{hero.maxInspiration}</span>
                    </span>
                  </div>
                  <button
                    onClick={() =>
                      onUpdateHero((h) => ({
                        ...h,
                        inspiration: Math.min(h.maxInspiration + 2, h.inspiration + 1),
                      }))
                    }
                    className="w-5 h-5 rounded-full bg-black/45 hover:bg-black/70 text-teal-100 text-xs font-bold border border-teal-400/40"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Fear & Damage Pills (matching physical card!) */}
              <div className="grid grid-cols-2 gap-1">
                <div
                  className={`rounded-lg px-1.5 py-1 border text-center ${
                    isLastStandFear
                      ? 'bg-purple-900/80 border-purple-400'
                      : 'bg-gradient-to-b from-[#e4d7b8] to-[#cbb990] border-[#78613a]'
                  }`}
                >
                  <div
                    className={`text-[9px] font-bold uppercase ${
                      isLastStandFear ? 'text-purple-100' : 'text-[#2c2113]'
                    }`}
                  >
                    {lang === 'en' ? 'Fear' : 'Peur'}
                  </div>
                  <div
                    className={`font-display text-xs font-extrabold ${
                      isLastStandFear ? 'text-white' : 'text-[#1e3d2f]'
                    }`}
                  >
                    {hero.fearCards.length}/{hero.maxFear}
                  </div>
                </div>
                <div
                  className={`rounded-lg px-1.5 py-1 border text-center ${
                    isLastStandDamage
                      ? 'bg-red-900/80 border-red-400'
                      : 'bg-gradient-to-b from-[#e4d7b8] to-[#cbb990] border-[#78613a]'
                  }`}
                >
                  <div
                    className={`text-[9px] font-bold uppercase ${
                      isLastStandDamage ? 'text-red-100' : 'text-[#2c2113]'
                    }`}
                  >
                    {lang === 'en' ? 'Dmg' : 'Dégât'}
                  </div>
                  <div
                    className={`font-display text-xs font-extrabold ${
                      isLastStandDamage ? 'text-white' : 'text-[#7d1e1a]'
                    }`}
                  >
                    {hero.damageCards.length}/{hero.maxDamage}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Cream Parchment Ability Box */}
          <div className="rounded-lg bg-gradient-to-b from-[#ebe0c6] to-[#d9c8a0] border border-[#856b40] px-3 py-2 shadow-inner">
            <p className="font-lore text-[13px] text-[#241b10] leading-snug">
              {abilityText || (lang === 'en' ? 'Hero special ability.' : 'Capacité spéciale du héros.')}
            </p>
          </div>
        </div>
      </div>

      {/* Utility Footer Strip: Role selector, Actions, XP, Deck/Discard counts */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pt-0.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={hero.roleId}
            onChange={(e) => onUpdateHero((h) => ({ ...h, roleId: e.target.value }))}
            className="bg-stone-950/90 border border-amber-500/35 rounded-lg px-2 py-1 text-xs text-amber-200 outline-none"
          >
            {ROLE_CATALOG.map((r) => (
              <option key={r.id} value={r.id}>
                {lang === 'en' ? `Role: ${r.name}` : `Rôle : ${r.name}`}
              </option>
            ))}
          </select>
          <span className="text-[11px] text-stone-300">
            {lang === 'en' ? 'Deck' : 'Pioche'}: <strong className="text-amber-200">{hero.deck.length}</strong> •{' '}
            {lang === 'en' ? 'Discard' : 'Défausse'}: <strong className="text-stone-100">{hero.discard.length}</strong>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() =>
              onUpdateHero((h) => ({
                ...h,
                actionsRemaining: h.actionsRemaining === 0 ? 2 : h.actionsRemaining - 1,
              }))
            }
            className="px-2 py-1 rounded-lg bg-emerald-950/70 border border-emerald-500/40 text-[11px] text-emerald-200 hover:bg-emerald-900/60"
          >
            Actions: <strong>{hero.actionsRemaining}/2</strong>
          </button>

          <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-stone-950/80 border border-stone-700 text-[11px]">
            <Award className="w-3.5 h-3.5 text-sky-400" />
            <button
              onClick={() => onUpdateHero((h) => ({ ...h, xp: Math.max(0, h.xp - 1) }))}
              className="px-1 text-stone-400 hover:text-white"
            >
              -
            </button>
            <span className="font-bold text-sky-200">{hero.xp} XP</span>
            <button
              onClick={() => onUpdateHero((h) => ({ ...h, xp: h.xp + 1 }))}
              className="px-1 text-stone-400 hover:text-white"
            >
              +
            </button>
          </div>

          {canRemove && (
            <button
              onClick={onRemove}
              className="p-1 rounded-lg text-stone-400 hover:text-red-400 hover:bg-red-950/40 transition"
              title={lang === 'en' ? 'Remove hero' : 'Retirer ce héros'}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {(isLastStandDamage || isLastStandFear) && (
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-red-950/80 border border-red-500/60 text-xs text-red-100 font-bold">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{ui.lastStand}</span>
        </div>
      )}
    </div>
  );
};
