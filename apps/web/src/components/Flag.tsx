import { FACTIONS, isNation } from '@shadow-front/game-data';
import type { FactionId } from '@shadow-front/shared-types';
import { flagUrl } from '../game/nationFlags';
import { useT } from '../i18n';

/** National flag, or a square in the faction's colour. `className` sets the size. */
export function Flag({ faction, className = 'h-3.5 w-5' }: { faction: FactionId; className?: string }) {
  const t = useT();
  const name = t(FACTIONS[faction].name);
  return isNation(faction) ? (
    <img src={flagUrl(faction)} alt={name} title={name} className={`${className} shrink-0 rounded-[1px] object-cover ring-1 ring-black/40`} />
  ) : (
    <span
      title={name}
      className={`${className} shrink-0 rounded-sm`}
      style={{ background: `#${FACTIONS[faction].color.toString(16).padStart(6, '0')}` }}
    />
  );
}
