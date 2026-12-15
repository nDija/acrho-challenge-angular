import type { SeasonStandings } from './acrho-api.service';

// Avoid repeating the property names for thousands of runners in each cached HTML page.
type Row = [number, string, string, string | null, number, number, number, string | null];
export type PackedStandings = Omit<SeasonStandings, 'entries'> & { rows: Row[] };

export function packStandings({ entries, ...season }: SeasonStandings): PackedStandings {
  return {
    ...season,
    rows: entries.map(({ runnerId, firstName, lastName, category, score, pictureUrl }) => [
      runnerId, firstName, lastName, category, score.participations, score.resultPoints,
      score.bonusPoints, pictureUrl ?? null,
    ]),
  };
}

export function unpackStandings({ rows, ...season }: PackedStandings): SeasonStandings {
  return {
    ...season,
    entries: rows.map(([runnerId, firstName, lastName, category, participations, resultPoints, bonusPoints, pictureUrl]) =>
      ({ runnerId, firstName, lastName, category, score: { participations, resultPoints, bonusPoints }, pictureUrl })),
  };
}
