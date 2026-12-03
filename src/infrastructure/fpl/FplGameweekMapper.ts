import { FplGameweek, FplRecommendationCandidate } from '../../domain/entities/FplGameweek';
import { FplGameweekResponse } from './FplPlayer';
import { mapFplPlayer } from './FplPlayerMapper';

export function mapFplGameweek(response: FplGameweekResponse): FplGameweek {
  const completedGameweeks = response.events.filter((event) => event.finished).length;
  const candidates = response.elements.map((element): FplRecommendationCandidate => {
    const team = response.teams.find((candidate) => candidate.id === element.team);
    const fixtures = response.fixtures
      .filter((fixture) => fixture.team_h === element.team || fixture.team_a === element.team)
      .map((fixture) => {
        const isHome = fixture.team_h === element.team;
        const opponentId = isHome ? fixture.team_a : fixture.team_h;
        const opponent = response.teams.find((candidate) => candidate.id === opponentId);

        return {
          opponent: opponent?.short_name ?? 'TBC',
          isHome,
          difficulty: isHome ? fixture.team_h_difficulty : fixture.team_a_difficulty,
          kickoffTime: fixture.kickoff_time ?? '',
        };
      });

    return {
      player: mapFplPlayer(element, response.teams, response.element_types),
      teamId: element.team,
      teamShortName: team?.short_name ?? 'UNK',
      price: element.now_cost / 10,
      officialExpectedPoints: parseOptionalNumber(element.ep_next),
      status: element.status,
      chanceOfPlaying: element.chance_of_playing_next_round ?? undefined,
      starts: element.starts ?? 0,
      completedGameweeks,
      fixtures,
    };
  });

  return {
    number: response.event.id,
    name: response.event.name,
    deadline: response.event.deadline_time,
    candidates,
  };
}

function parseOptionalNumber(value: string | null | undefined): number | undefined {
  if (value === null || value === undefined || value === '') {
    return undefined;
  }

  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}
