export interface Club {
  id: number;
  name: string;
  normalized: string;
  runners: number;
  registrations: number;
  results: number;
}
export interface ClubAlias { owner: number; root: number; name: string; mergedId?: number | null }
export type ClubAction = 'MERGE' | 'SPLIT' | 'IGNORE' | 'RESTORE' | 'RENAME' | 'ADD_ALIAS' | 'REMOVE_ALIAS';
export type Reason = 'SPELLING' | 'TYPO' | 'PREFIX';
export interface ClubRequest {
  year: number;
  action: ClubAction;
  source: number;
  target?: number;
  name?: string;
  revision?: string;
}
export interface ClubPreview {
  revision: string;
  seasons: {
    year: number; runners: number; registrations: number; results: number;
    activeSource: number; activeTarget: number;
  }[];
}
export interface ClubDirectory {
  year: number;
  years: number[];
  clubs: Club[];
  suggestions: { first: number; second: number; reason: Reason; common: number }[];
  ignored: { first: number; second: number }[];
  aliases: ClubAlias[];
  history: {
    id: number; year: number | null; action: ClubAction; sourceId: number; targetId?: number;
    sourceName: string; targetName: string; adminId?: number; createdAt: string;
  }[];
}
