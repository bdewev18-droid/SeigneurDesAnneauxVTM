import React from 'react';
import { EquipmentItem } from '../types/game';
import { Language } from '../lib/i18n';

interface EquipmentCardViewProps {
  item: EquipmentItem;
  lang: Language;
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

const SLOT_ICON: Record<EquipmentItem['slot'], { emoji: string; fr: string; en: string }> = {
  weapon: { emoji: '⚔️', fr: 'Arme', en: 'Weapon' },
  armor: { emoji: '🛡️', fr: 'Armure', en: 'Armor' },
  trinket: { emoji: '💍', fr: 'Accessoire', en: 'Trinket' },
  mount: { emoji: '🐎', fr: 'Monture', en: 'Mount' },
};

const TIER_ROMAN = ['I', 'II', 'III', 'IV'];

export const EquipmentCardView: React.FC<EquipmentCardViewProps> = ({ item, lang, actions }) => {
  const displayName = lang === 'en' ? item.nameEn || item.name : item.nameFr || item.name;
  const displayEffect = lang === 'en' ? item.effectEn || item.effect : item.effectFr || item.effect;
  const slotMeta = SLOT_ICON[item.slot] || SLOT_ICON.weapon;
  const artSrc = ART_POOL[hashIndex(item.nameEn || item.name, ART_POOL.length)];
  const roman = TIER_ROMAN[Math.min(3, Math.max(0, item.tier - 1))];

  return (
    <div className="rounded-xl p-1.5 bg-gradient-to-b from-[#665131] via-[#382b19] to-[#241c11] border-2 border-[#b59352]/70 shadow-xl flex flex-col justify-between">
      {/* TOP HALF: Warm Cream Parchment Rules Box (exact physical weapon card layout!) */}
      <div className="rounded-t-lg bg-gradient-to-b from-[#ede2c8] via-[#e4d5b2] to-[#d6c397] border border-[#82683d] p-2.5 min-h-[104px] relative">
        {/* Top-left stat/slot gem */}
        <div
          className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-[#243b4a] border-2 border-[#a88a50] flex items-center justify-center text-[11px] shadow"
          title={lang === 'en' ? slotMeta.en : slotMeta.fr}
        >
          {slotMeta.emoji}
        </div>
        <p className="font-lore text-[12.5px] text-[#221a0f] leading-snug whitespace-pre-line pl-7">
          {displayEffect}
        </p>
      </div>

      {/* MIDDLE: Cream Item Name Ribbon + Gold Diamond Tier Badge */}
      <div className="relative -my-1 z-10 flex items-center justify-between px-2.5 py-1 bg-gradient-to-b from-[#f2e7ce] to-[#d4c094] border-y-2 border-[#7a5f34] shadow">
        <span className="font-display text-xs font-extrabold text-[#241a0d] truncate pr-2">
          {displayName}
        </span>
        <span className="w-6 h-6 rotate-45 bg-gradient-to-br from-[#f5e3b3] to-[#b89247] border border-[#5e4621] flex items-center justify-center shrink-0 shadow">
          <span className="-rotate-45 font-display text-[10px] font-extrabold text-[#241a0d]">
            {roman}
          </span>
        </span>
      </div>

      {/* BOTTOM HALF: Artwork Window + Footer */}
      <div className="rounded-b-lg overflow-hidden border border-[#7a5f34] bg-[#16130e] relative">
        <div className="h-24 relative overflow-hidden">
          <img
            src={artSrc}
            alt={displayName}
            className="w-full h-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
          <div className="absolute bottom-1.5 left-2 right-2 flex items-center justify-between text-[10px] text-amber-200/90 font-semibold">
            <span>{lang === 'en' ? slotMeta.en : slotMeta.fr}</span>
            <span className="px-1.5 py-0.5 rounded bg-black/65 border border-amber-500/40 font-display">
              Tier {roman}
            </span>
          </div>
        </div>
        {actions && (
          <div className="p-1.5 bg-[#1a1610] border-t border-[#5e4a2b] flex items-center gap-1.5">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
};
