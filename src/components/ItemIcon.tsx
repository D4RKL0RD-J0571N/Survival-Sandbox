import { ITEMS } from '../data/definitions';
import type { ItemId } from '../data/types';
import { useItemAssetUrl } from './ui/UiFrame';

interface ItemIconProps {
  itemId: ItemId;
  className?: string;
}

/**
 * Renders the decoded hand-painted item PNG from ITEM_IMAGE_PATHS when available,
 * and falls back seamlessly to code-authored SVG icons matched to each item's
 * in-world material palette 1-to-1.
 */
export function ItemIcon({ itemId, className = 'w-7 h-7' }: ItemIconProps) {
  const readyImageUrl = useItemAssetUrl(itemId);
  const def = ITEMS[itemId];
  const primary = def.iconColor;
  const accent = def.accentColor;

  if (readyImageUrl) {
    return (
      <img
        src={readyImageUrl}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        draggable={false}
        className={`${className} object-contain shrink-0 select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]`}
      />
    );
  }

  if (itemId === 'wood_pickaxe' || itemId === 'stone_pickaxe' || itemId === 'iron_pickaxe') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          d="M5 19 L14 10"
          stroke="#21160d"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <path
          d="M5 19 L14 10"
          stroke="#9c6638"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M7 5 C11 3.5, 16.5 5.5, 19.5 11.5 L16.8 13 C14.5 9.2, 11.2 7.8, 7.6 8.2 Z"
          fill={primary}
          stroke="#181b1d"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M9.5 6.2 C12.5 5.8, 15.5 7.2, 17.5 10.5" stroke={accent} strokeWidth="1.2" fill="none" />
      </svg>
    );
  }

  if (itemId === 'timber_axe') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M5 19 L15 9" stroke="#21160d" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M5 19 L15 9" stroke="#9c6638" strokeWidth="2.4" strokeLinecap="round" />
        <path
          d="M12 6 L19 5 C20 9, 18.5 12.5, 15 14 L12 10 Z"
          fill={primary}
          stroke="#181b1d"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M17.8 6.5 C18.2 9, 17.2 11.2, 15.4 12.5" stroke={accent} strokeWidth="1.2" fill="none" />
      </svg>
    );
  }

  if (itemId === 'stone_spear' || itemId === 'iron_spear') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M4 20 L16 8" stroke="#21160d" strokeWidth="3.8" strokeLinecap="round" />
        <path d="M4 20 L16 8" stroke="#8f5b30" strokeWidth="2.1" strokeLinecap="round" />
        <path
          d="M14 6 L21 3 L18 10 Z"
          fill={primary}
          stroke="#181b1d"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path d="M15.8 6.2 L19.4 4.6" stroke={accent} strokeWidth="1" />
      </svg>
    );
  }

  if (itemId === 'copper_blade') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M5 19 L9.5 14.5" stroke="#472814" strokeWidth="3" strokeLinecap="round" />
        <path d="M7.5 12.5 L11.5 16.5" stroke="#d9a24a" strokeWidth="2.4" strokeLinecap="round" />
        <path
          d="M9.5 14.5 L19 4 L20 5 L11.5 16.5 Z"
          fill={primary}
          stroke="#21120a"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <path d="M11 13.5 L18.5 5" stroke={accent} strokeWidth="1" />
      </svg>
    );
  }

  if (itemId === 'fiber_tunic' || itemId === 'copper_cuirass' || itemId === 'iron_mail') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          d="M7 5 L10 4 L12 6 L14 4 L17 5 L20 9 L17.5 11.5 L16.5 10.5 L16.5 20 L7.5 20 L7.5 10.5 L6.5 11.5 L4 9 Z"
          fill={primary}
          stroke="#181b1d"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path d="M12 6 V20 M8.5 12 H15.5" stroke={accent} strokeWidth="1.3" opacity="0.85" />
      </svg>
    );
  }

  if (itemId === 'lumen_charm') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <circle cx="12" cy="7" r="2.2" fill="none" stroke="#e0a84c" strokeWidth="1.5" />
        <polygon
          points="12,8 17.5,13.5 12,20 6.5,13.5"
          fill={primary}
          stroke="#132d33"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <polygon points="12,10 15,13.5 12,17.8 9,13.5" fill={accent} opacity="0.82" />
      </svg>
    );
  }

  if (itemId === 'torch_item' || itemId === 'campfire_kit') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        {itemId === 'torch_item' ? (
          <>
            <rect x="10" y="11" width="4" height="10" rx="1.2" fill="#7c4e27" stroke="#1a120a" strokeWidth="1.4" />
            <path d="M8.5 11.5 L15.5 11.5 L14.2 14 L9.8 14 Z" fill="#464d54" stroke="#181b1d" strokeWidth="1.2" />
            <path d="M12 3 C15.5 6, 15.8 9.8, 12 11.5 C8.2 9.8, 8.5 6, 12 3 Z" fill={primary} stroke="#3d1d08" strokeWidth="1.2" />
            <ellipse cx="12" cy="8.5" rx="1.7" ry="2.4" fill={accent} />
          </>
        ) : (
          <>
            <path d="M5 18 L19 14 M5 14 L19 18" stroke="#6b401d" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M12 4 C16.5 8, 17 13, 12 15.5 C7 13, 7.5 8, 12 4 Z" fill={primary} stroke="#3b1908" strokeWidth="1.3" />
            <ellipse cx="12" cy="11.5" rx="2.2" ry="3.2" fill={accent} />
          </>
        )}
      </svg>
    );
  }

  if (itemId === 'wild_berry' || itemId === 'field_ration' || itemId === 'glow_cap') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        {itemId === 'glow_cap' ? (
          <>
            <rect x="9.5" y="12" width="5" height="8" rx="2" fill="#c2ddd6" stroke="#162b28" strokeWidth="1.4" />
            <path d="M4.5 13 C4.5 6.5, 19.5 6.5, 19.5 13 Z" fill={primary} stroke="#162b28" strokeWidth="1.4" />
            <circle cx="10" cy="9.8" r="1.4" fill={accent} />
            <circle cx="14.5" cy="10.4" r="1.1" fill={accent} />
          </>
        ) : itemId === 'wild_berry' ? (
          <>
            <path d="M12 5 C15 4, 17 5.5, 18 7.5 C15.5 8, 13.5 7.5, 12 5 Z" fill="#4f8238" stroke="#182b12" strokeWidth="1.2" />
            <circle cx="9.5" cy="13.5" r="4.2" fill={primary} stroke="#2b0c10" strokeWidth="1.4" />
            <circle cx="14.8" cy="14.5" r="4.2" fill={primary} stroke="#2b0c10" strokeWidth="1.4" />
            <circle cx="12.2" cy="10.2" r="3.6" fill={primary} stroke="#2b0c10" strokeWidth="1.4" />
            <circle cx="11.2" cy="9" r="1.1" fill={accent} />
          </>
        ) : (
          <>
            <rect x="4" y="6" width="16" height="12" rx="3" fill={primary} stroke="#2b1e10" strokeWidth="1.5" />
            <path d="M4 11 H20 M12 6 V18" stroke={accent} strokeWidth="1.6" />
          </>
        )}
      </svg>
    );
  }

  if (itemId === 'wood_log') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          d="M5 14 L14 5 C16.2 4.5, 19.5 7.8, 19 10 L10 19 C7.8 19.5, 4.5 16.2, 5 14 Z"
          fill={primary}
          stroke="#21140b"
          strokeWidth="1.5"
        />
        <ellipse cx="7.5" cy="16.5" rx="2.6" ry="3.2" transform="rotate(-45 7.5 16.5)" fill={accent} stroke="#21140b" strokeWidth="1.2" />
      </svg>
    );
  }

  if (itemId === 'plant_fiber') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M7 20 Q9 12, 6 5 M12 20 Q12 11, 13 4 M17 20 Q15 12, 19 6" stroke={primary} strokeWidth="2.8" strokeLinecap="round" fill="none" />
        <path d="M8 14 H16" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }

  if (itemId === 'lumen_crystal') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <polygon points="12,3 17,11 14.5,20 9.5,20 7,11" fill={primary} stroke="#10323a" strokeWidth="1.5" strokeLinejoin="round" />
        <polygon points="12,4.5 14.5,11 12,18.5 9.5,11" fill={accent} opacity="0.7" />
      </svg>
    );
  }

  if (itemId === 'storage_chest_kit') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <rect x="3.5" y="7" width="17" height="12" rx="2" fill={primary} stroke="#1d140c" strokeWidth="1.5" />
        <path d="M3.5 11.5 H20.5 M7 7 V19 M17 7 V19" stroke={accent} strokeWidth="1.3" />
        <rect x="10.5" y="10" width="3" height="3" rx="0.5" fill="#fde68a" stroke="#1d140c" strokeWidth="0.9" />
      </svg>
    );
  }

  if (
    itemId === 'timber_wall_kit' ||
    itemId === 'stone_wall_kit' ||
    itemId === 'timber_floor_kit' ||
    itemId === 'workbench_kit'
  ) {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <rect x="4" y="5" width="16" height="14" rx="2" fill={primary} stroke="#1d1b18" strokeWidth="1.5" />
        <path d="M4 10 H20 M4 15 H20 M12 5 V10 M9 10 V15 M15 15 V19" stroke={accent} strokeWidth="1.2" opacity="0.75" />
      </svg>
    );
  }

  // Ores & Stones (stone_chunk, coal_ore, copper_ore, iron_ore)
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon
        points="6,17 4,11 9,6 16,6.5 20,12 17.5,18 10,19"
        fill={primary}
        stroke="#181c1f"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <polygon points="9,8.5 14.5,8.5 16.5,12 12,13.5 8.5,11.5" fill={accent} opacity="0.82" />
    </svg>
  );
}
