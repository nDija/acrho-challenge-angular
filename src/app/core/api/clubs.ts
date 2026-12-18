export interface ClubSuggestion {
  field: Exclude<keyof ClubProfile, 'published' | 'logoBackground'>;
  value: string;
  source: string;
  ai: boolean;
}
export interface ClubProfilePreview {
  suggestions: ClubSuggestion[];
  warnings: string[];
  sources: string[];
}

export interface ClubProfile {
  logoBackground?: string | null;
  logoUrl?: string | null;
  description?: string | null;
  history?: string | null;
  foundedYear?: number | null;
  locality?: string | null;
  email?: string | null;
  website?: string | null;
  facebook?: string | null;
  instagram?: string | null;
  strava?: string | null;
  published: boolean;
}

export interface Club {
  profileStatus: 'MISSING' | 'DRAFT' | 'PUBLISHED';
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
