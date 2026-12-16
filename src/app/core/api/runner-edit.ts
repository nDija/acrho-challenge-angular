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
  results: { id: number; year: number; race: string; distance: number; category: string | null; club: string | null }[];
  bands: { code: string; gender: string; minAge: number; maxAge: number | null }[];
}

export interface RunnerEdit {
  revision: string;
  identity: Identity;
  season: Registration | null;
  corrections: number[];
  raceClubs: { resultId: number; club: string | null }[];
}
