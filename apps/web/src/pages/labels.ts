/** Names of the game modes (translation keys). */
export const MISSION_LABEL: Record<string, string> = {
  annihilation: 'Annihilation',
  decapitation: 'Decapitation',
  survival: 'Survival',
  tutorial: 'Tutorial',
  domination: 'Domination',
  ctf: 'Capture the Flag',
};

/** Match time as m:ss. */
export const matchTime = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
