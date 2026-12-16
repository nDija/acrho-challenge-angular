export interface AgeBand {
  code: string;
  gender: 'M' | 'F';
  minAge: number;
  maxAge: number | null;
}

export interface SeasonRules {
  status: 'VERIFIED' | 'PROVISIONAL' | 'UNKNOWN' | 'NO_STANDINGS';
  scoring: {
    minimumParticipations: number;
    bestResults: number;
    bonusPerRace: number;
    bonusLimit: number;
  };
  ageBasis: 'SEASON_YEAR' | 'PREVIOUS_YEAR_END';
  bands: AgeBand[];
  source: string | null;
}

export interface RuleRevision { year: number; version: number; rules: SeasonRules }
export interface RuleChange { version: number; rules: SeasonRules; confirmClosed: boolean }
export interface RuleHistory { version: number; createdAt: string; adminId: number | null; rules: SeasonRules }
interface Placement {
  category: string | null;
  overallRank: number | null;
  categoryRank: number | null;
  points: number;
  participations: number;
  provisional: boolean;
}
export interface RuleImpact { runnerId: number; before: Placement | null; after: Placement | null }

export interface SeasonFinding {
  runnerId: number;
  firstName: string;
  lastName: string;
  birthYear: number | null;
  gender: 'M' | 'F';
  categories: Record<string, number>;
  expected: string | null;
  reason: 'CATEGORY_MISMATCH' | 'MISSING_YEAR' | 'INVALID_YEAR' | 'NO_BAND';
  affected: number;
  jsonResults: number;
}

export interface SeasonAnalysis {
  year: number;
  version: number;
  runners: number;
  results: number;
  findings: SeasonFinding[];
}
