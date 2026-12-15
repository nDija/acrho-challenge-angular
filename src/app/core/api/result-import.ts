export interface ImportedResult {
  rank: number;
  firstName: string;
  lastName: string;
  category: string;
  time: string;
  club?: string;
  bib?: number;
  legacyId?: number;
  points?: number;
}

export interface ImportCandidate {
  id: number;
  calculatedCategory?: string | null;
  identity: {
    firstName: string;
    lastName: string;
    gender: string;
    birthYear?: number | null;
    legacyId?: number | null;
  };
  history: { year: number; category: string; club: string | null }[];
}

export interface ImportPreview {
  importId: number;
  routeId: number;
  revision: string;
  challenge: boolean;
  payload: { race?: string; registered?: number; results: ImportedResult[] };
  decisions: {
    status: 'AUTO' | 'REVIEW' | 'UNKNOWN';
    candidates: ImportCandidate[];
    reasons: string[];
  }[];
}

export type ImportChoice = { rank: number } & ({ runnerId: number } | { createLocal: true });
export interface ImportPublished { importId: number; results: number; newRunners: number; }
