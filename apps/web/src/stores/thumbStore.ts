import { create } from 'zustand';

/** Pictures of units and buildings in the player's colours (data URLs), taken from the 3D models once they are loaded. */
export const useThumbs = create<{ thumbs: Record<string, string>; add: (t: Record<string, string>) => void; clear: () => void }>(
  (set) => ({
    thumbs: {},
    add: (t) => set((s) => ({ thumbs: { ...s.thumbs, ...t } })),
    clear: () => set({ thumbs: {} }),
  }),
);
