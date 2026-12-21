/** Map (location) IDs – central, typed. Names live in i18n (`map.*`). */
export const MAP_IDS = ['nebelmoor', 'sturmklippen', 'mondbruch'] as const;
export type MapId = (typeof MAP_IDS)[number];

export const DEFAULT_MAP_ID: MapId = 'nebelmoor';
