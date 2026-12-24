import React from 'react';
import { Star, Leaf, Circle } from 'lucide-react';
import { SkillCard } from '../types/game';
import { Language, UI_TEXT } from '../lib/i18n';

interface SkillCardViewProps {
  card: SkillCard;
  lang: Language;
  heroColor?: string;
  compact?: boolean;
  actions?: React.ReactNode;
}

const CATEGORY_META: Record<
  SkillCard['category'],
  { labelFr: string; labelEn: string; accent: string; headerBg: string; border: string }
> = {
  basic: {
    labelFr: 'Base',
    labelEn: 'Basic',
    accent: '#c49f56',
    headerBg: 'from-amber-950/80 to-stone-900',
    border: 'border-amber-600/40',
  },
  hero: {
    labelFr: 'Héros',
    labelEn: 'Hero',
    accent: '#5ca87a',
    headerBg: 'from-emerald-950/80 to-stone-900',
    border: 'border-emerald-500/45',
  },
  role: {
    labelFr: 'Rôle',
    labelEn: 'Role',
    accent: '#5c94c4',
    headerBg: 'from-sky-950/80 to-stone-900',
    border: 'border-sky-500/45',
  },
  title: {
    labelFr: 'Titre',
    labelEn: 'Title',
    accent: '#e3bd56',
    headerBg: 'from-yellow-900/70 to-stone-900',
    border: 'border-yellow-400/55',
  },
  weakness: {
    labelFr: 'Faiblesse',
    labelEn: 'Weakness',
    accent: '#c94c4c',
    headerBg: 'from-red-950/85 to-stone-950',
    border: 'border-red-500/55',
  },
  custom: {
    labelFr: 'Perso',
    labelEn: 'Custom',
    accent: '#a67cd4',
    headerBg: 'from-purple-950/75 to-stone-900',
    border: 'border-purple-500/45',
  },
};

export const SkillCardView: React.FC<SkillCardViewProps> = ({
  card,
  lang,
  heroColor,
  compact = false,
  actions,
}) => {
  const meta = CATEGORY_META[card.category] || CATEGORY_META.basic;
  const ui = UI_TEXT[lang];

  const displayName = lang === 'en' ? card.nameEn || card.name : card.nameFr || card.name;
  const displayEffect = lang === 'en' ? card.effectEn || card.effect : card.effectFr || card.effect;
  const displayTrait = lang === 'en' ? card.traitEn || card.trait : card.traitFr || card.trait;

  return (
    <div
      className={`rounded-xl overflow-hidden border ${meta.border} bg-gradient-to-b from-[#1e201a] via-[#171915] to-[#121410] shadow-lg flex flex-col justify-between transition hover:border-amber-400/60`}
    >
      {/* Top Card Header (JiME mini-card layout) */}
      <div
        className={`bg-gradient-to-r ${meta.headerBg} px-2.5 py-2 border-b border-amber-500/20 flex items-center justify-between gap-2`}
        style={
          card.category === 'hero' && heroColor
            ? { backgroundImage: `linear-gradient(90deg, ${heroColor}55, rgba(24,25,22,0.95))` }
            : undefined
        }
      >
        <div className="flex items-center gap-2 min-w-0">
          {/* Symbol Medallion */}
          <div
            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 border shadow-inner ${
              card.symbol === 'success'
                ? 'bg-amber-500/25 border-amber-300/70 text-amber-200'
                : card.symbol === 'fate'
                ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-200'
                : 'bg-stone-900/90 border-stone-700 text-stone-500'
            }`}
            title={
              card.symbol === 'success'
                ? ui.success
                : card.symbol === 'fate'
                ? ui.fate
                : ui.blank
            }
          >
            {card.symbol === 'success' ? (
              <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
            ) : card.symbol === 'fate' ? (
              <Leaf className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <Circle className="w-2.5 h-2.5" />
            )}
          </div>

          <div className="min-w-0">
            <div className="font-display text-xs font-bold text-amber-100 leading-tight truncate">
              {displayName}
            </div>
            <div className="text-[10px] text-stone-400 flex items-center gap-1.5">
              <span style={{ color: meta.accent }} className="font-semibold">
                {lang === 'en' ? meta.labelEn : meta.labelFr}
              </span>
              {card.ownerLabel && <span className="truncate">• {card.ownerLabel}</span>}
            </div>
          </div>
        </div>

        {/* XP / Card Number */}
        <div className="flex items-center gap-1 shrink-0">
          {card.xpCost > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-sky-950/90 border border-sky-400/45 text-[10px] font-bold text-sky-200">
              {card.xpCost} XP
            </span>
          )}
          {card.cardNumber && (
            <span className="text-[10px] font-mono text-stone-500">#{card.cardNumber}</span>
          )}
        </div>
      </div>

      {/* Trait Strip + Ability Text (Parchment Card Body) */}
      <div className={`${compact ? 'px-2.5 py-2' : 'px-3 py-2.5'} space-y-1.5 flex-1`}>
        {displayTrait && (
          <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/85 italic">
            {displayTrait}
          </div>
        )}
        <p className="font-lore text-[13px] text-stone-200/95 leading-snug whitespace-pre-line">
          {displayEffect}
        </p>
      </div>

      {/* Optional Footer Actions */}
      {actions && (
        <div className="px-2.5 py-2 border-t border-stone-800/80 bg-black/25 flex flex-wrap gap-1.5">
          {actions}
        </div>
      )}
    </div>
  );
};
