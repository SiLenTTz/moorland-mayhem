/** Game mode IDs – central, typed. Names live in i18n (`mode.*`). */
export const MODE_IDS = ['classic', 'blitz', 'precision', 'endless', 'daily', 'zen'] as const;
export type ModeId = (typeof MODE_IDS)[number];

export const DEFAULT_MODE_ID: ModeId = 'classic';
