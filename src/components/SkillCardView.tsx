import React from 'react';
import { Star, Leaf } from 'lucide-react';
import { SkillCard } from '../types/game';
import { Language, UI_TEXT } from '../lib/i18n';

interface SkillCardViewProps {
  card: SkillCard;
  lang: Language;
  heroColor?: string;
  compact?: boolean;
  actions?: React.ReactNode;
}

const ART_POOL = [
  './assets/campaigns/bones_of_arnor.webp',
  './assets/campaigns/hunt_ember_crown.webp',
  './assets/campaigns/shadowed_paths.webp',
  './assets/campaigns/haunting_dale.webp',
  './assets/campaigns/spreading_war.webp',
  './assets/campaigns/poison_promise.webp',
];

function hashIndex(str: string, mod: number): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h % mod;
}

const CATEGORY_FRAME: Record<
  SkillCard['category'],
  { labelFr: string; labelEn: string; frameGrad: string; border: string; xpBg: string }
> = {
  basic: {
    labelFr: 'Base',
    labelEn: 'Basic',
    frameGrad: 'from-[#4f422b] via-[#2d2518] to-[#1d1810]',
    border: 'border-[#a88a50]/65',
    xpBg: 'bg-[#3d3322]',
  },
  hero: {
    labelFr: 'Héros',
    labelEn: 'Hero',
    frameGrad: 'from-[#284735] via-[#1c3024] to-[#121f17]',
    border: 'border-[#74a87e]/65',
    xpBg: 'bg-[#1f422b]',
  },
  role: {
    labelFr: 'Rôle',
    labelEn: 'Role',
    frameGrad: 'from-[#3d4d2c] via-[#27331d] to-[#192113]',
    border: 'border-[#96ad6b]/65',
    xpBg: 'bg-[#2a3b1f]',
  },
  title: {
    labelFr: 'Titre',
    labelEn: 'Title',
    frameGrad: 'from-[#6b5322] via-[#453414] to-[#261c0b]',
    border: 'border-[#e0bd5e]/75',
    xpBg: 'bg-[#5c4314]',
  },
  weakness: {
    labelFr: 'Faiblesse',
    labelEn: 'Weakness',
    frameGrad: 'from-[#5e2121] via-[#381414] to-[#210c0c]',
    border: 'border-[#c45656]/70',
    xpBg: 'bg-[#4d1818]',
  },
  custom: {
    labelFr: 'Perso',
    labelEn: 'Custom',
    frameGrad: 'from-[#46305c] via-[#2b1d38] to-[#1a1221]',
    border: 'border-[#a57cd4]/65',
    xpBg: 'bg-[#38234a]',
  },
};

export const SkillCardView: React.FC<SkillCardViewProps> = ({
  card,
  lang,
  compact = false,
  actions,
}) => {
  const frame = CATEGORY_FRAME[card.category] || CATEGORY_FRAME.basic;
  const ui = UI_TEXT[lang];

  const displayName = lang === 'en' ? card.nameEn || card.name : card.nameFr || card.name;
  const displayEffect = lang === 'en' ? card.effectEn || card.effect : card.effectFr || card.effect;
  const displayTrait = lang === 'en' ? card.traitEn || card.trait : card.traitFr || card.trait;
  const artSrc = ART_POOL[hashIndex(card.templateId || card.name, ART_POOL.length)];
  const ownerFooter = card.ownerLabel
    ? `${card.ownerLabel}${card.cardNumber ? ` ${card.cardNumber}` : ''}`
    : `${lang === 'en' ? frame.labelEn : frame.labelFr}${card.cardNumber ? ` ${card.cardNumber}` : ''}`;

  return (
    <div
      className={`rounded-xl p-1.5 bg-gradient-to-b ${frame.frameGrad} border-2 ${frame.border} shadow-xl flex flex-col justify-between transition hover:brightness-105`}
    >
      {/* TOP HALF: Artwork Window + Top-Left Circular Symbol Medallion (exact JiME physical card!) */}
      <div className={`relative rounded-t-lg overflow-hidden border border-[#7d653b] bg-[#14120e] ${compact ? 'h-20' : 'h-28'}`}>
        <img
          src={artSrc}
          alt={displayName}
          className="w-full h-full object-cover opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/35" />

        {/* Top-Left Symbol Medallion (Sunburst = Success, Leaf = Fate) */}
        {card.symbol !== 'none' && (
          <div
            className={`absolute top-1.5 left-1.5 w-7 h-7 rounded-full border-2 flex items-center justify-center shadow-lg ${
              card.symbol === 'success'
                ? 'bg-gradient-to-br from-[#d97724] to-[#8c3d11] border-[#f5d27a] text-[#fff2c2]'
                : 'bg-gradient-to-br from-[#2b3b2d] to-[#152118] border-[#d6dec9] text-[#f0f7e6]'
            }`}
            title={card.symbol === 'success' ? ui.success : ui.fate}
          >
            {card.symbol === 'success' ? (
              <Star className="w-4 h-4 fill-current" />
            ) : (
              <Leaf className="w-4 h-4 fill-current" />
            )}
          </div>
        )}
      </div>

      {/* MIDDLE: Cream Parchment Title Banner */}
      <div className="relative -my-1 z-10 px-2.5 py-1 bg-gradient-to-b from-[#f2e8ce] to-[#d6c396] border-y-2 border-[#785e33] text-center shadow">
        <div className="font-display text-xs font-extrabold text-[#241b10] tracking-wide truncate">
          {displayName}
        </div>
      </div>

      {/* BOTTOM HALF: Warm Cream Parchment Rules Box + XP Medallion + Owner Ribbon */}
      <div className="rounded-b-lg bg-gradient-to-b from-[#ece1c6] via-[#e2d3ae] to-[#d2be90] border border-[#7d653b] px-2.5 pt-2 pb-1.5 flex-1 flex flex-col justify-between gap-1.5">
        <div className="space-y-1">
          {displayTrait && (
            <div className="text-center font-lore italic font-semibold text-[11px] text-[#4a3922]">
              {displayTrait}
            </div>
          )}
          <p className="font-lore text-[12.5px] text-[#21190e] leading-snug whitespace-pre-line">
            {displayEffect}
          </p>
        </div>

        {/* Bottom Footer: XP Medallion (left) + Owner/Card # Ribbon (center) */}
        <div className="flex items-center justify-between pt-1 mt-auto">
          <span
            className={`w-6 h-6 rounded-full ${frame.xpBg} border border-[#c4a668] text-[10px] font-display font-bold text-[#f2e4c2] flex items-center justify-center shadow shrink-0`}
            title={card.xpCost > 0 ? `${card.xpCost} XP` : 'Carte de départ'}
          >
            {card.xpCost > 0 ? card.xpCost : 'X'}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-[#cbb689]/80 border border-[#8a7043]/60 text-[10px] font-lore font-semibold text-[#2d2213] truncate mx-1">
            {ownerFooter}
          </span>
          <span className="w-6 shrink-0" />
        </div>
      </div>

      {/* Optional Interactive Action Buttons below card */}
      {actions && (
        <div className="pt-1.5 flex flex-wrap gap-1.5">
          {actions}
        </div>
      )}
    </div>
  );
};
