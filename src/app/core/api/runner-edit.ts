import type { RuleRevision } from './season-rules';

interface Identity {
  firstName: string;
  lastName: string;
  birthYear: number | null;
  gender: 'M' | 'F';
}

export interface Registration {
  year: number;
  club: string | null;
  bib: number | null;
}

export interface EditableRunner {
  revision: string;
  identity: Identity;
  seasons: Registration[];
  results: { id: number; closed: boolean; year: number; race: string; distance: number; category: string | null; club: string | null }[];
  seasonRules: Record<number, RuleRevision>;
  bands: { code: string; gender: string; minAge: number; maxAge: number | null }[];
}

export interface RunnerEdit {
  revision: string;
  identity: Identity;
  season: Registration | null;
  scope: 'MANUAL' | 'SEASON' | 'CAREER';
  confirmClosed: boolean;
  corrections: number[];
  raceClubs: { resultId: number; club: string | null }[];
}
