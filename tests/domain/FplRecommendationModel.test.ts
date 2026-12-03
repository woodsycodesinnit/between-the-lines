import { describe, expect, it } from 'vitest';
import {
  FplGameweek,
  FplRecommendationCandidate,
} from '../../src/domain/entities/FplGameweek';
import { FplPlayer } from '../../src/domain/entities/FplPlayer';
import { FplRecommendationModel } from '../../src/domain/services/FplRecommendationModel';

describe('FPL recommendation model', () => {
  const model = new FplRecommendationModel();

  it('raises a player estimate for an easier home fixture', () => {
    const easyFixture = createCandidate({
      fixtures: [{ opponent: 'RIV', isHome: true, difficulty: 1, kickoffTime: '' }],
    });
    const hardFixture = createCandidate({
      fixtures: [{ opponent: 'TOP', isHome: false, difficulty: 5, kickoffTime: '' }],
    });

    const result = model.recommend(createGameweek([easyFixture, hardFixture]));

    expect(result.recommendations[0].candidate).toBe(easyFixture);
    expect(result.recommendations[0].projectedPoints)
      .toBeGreaterThan(result.recommendations[1].projectedPoints);
  });

  it('accounts for double Gameweeks and excludes unavailable or blanking players', () => {
    const singleFixture = createCandidate({
      player: createPlayer({ id: 'single' }),
      fixtures: [{ opponent: 'RIV', isHome: true, difficulty: 3, kickoffTime: '' }],
    });
    const doubleFixture = createCandidate({
      player: createPlayer({ id: 'double' }),
      fixtures: [
        { opponent: 'RIV', isHome: true, difficulty: 3, kickoffTime: '' },
        { opponent: 'TOP', isHome: false, difficulty: 3, kickoffTime: '' },
      ],
    });
    const injured = createCandidate({
      player: createPlayer({ id: 'injured' }),
      status: 'i',
    });
    const blanking = createCandidate({
      player: createPlayer({ id: 'blanking' }),
      fixtures: [],
    });

    const result = model.recommend(createGameweek([
      singleFixture,
      doubleFixture,
      injured,
      blanking,
    ]));

    const singleProjection = result.recommendations.find(
      (recommendation) => recommendation.candidate.player.id === 'single',
    );
    const doubleProjection = result.recommendations.find(
      (recommendation) => recommendation.candidate.player.id === 'double',
    );

    expect(doubleProjection?.projectedPoints).toBeGreaterThan(singleProjection?.projectedPoints ?? 0);
    expect(result.recommendations).toHaveLength(2);
  });

  it('explains recommendations and lowers confidence when availability is uncertain', () => {
    const doubtful = createCandidate({
      status: 'd',
      chanceOfPlaying: 25,
    });

    const result = model.recommend(createGameweek([doubtful])).recommendations[0];

    expect(result.confidence).toBe('Low');
    expect(result.reasons.some((reason) => reason.includes('FDR'))).toBe(true);
    expect(result.reasons.some((reason) => reason.includes('25% chance'))).toBe(true);
  });

  it('does not use official FPL xPts when calculating its own projection', () => {
    const candidate = createCandidate({ officialExpectedPoints: 4.2 });
    const officialComparisonOnly = createCandidate({ officialExpectedPoints: 12.8 });

    const firstEstimate = model.recommend(createGameweek([candidate])).recommendations[0].projectedPoints;
    const secondEstimate = model.recommend(createGameweek([officialComparisonOnly]))
      .recommendations[0].projectedPoints;

    expect(firstEstimate).toBe(secondEstimate);
  });
});

function createGameweek(candidates: FplRecommendationCandidate[]): FplGameweek {
  return {
    number: 14,
    name: 'Gameweek 14',
    deadline: '2026-12-05T11:00:00Z',
    candidates,
  };
}

function createCandidate(
  overrides: Partial<FplRecommendationCandidate> = {},
): FplRecommendationCandidate {
  return {
    player: createPlayer(),
    teamId: 1,
    teamShortName: 'EXM',
    price: 7.2,
    status: 'a',
    chanceOfPlaying: 100,
    starts: 10,
    completedGameweeks: 10,
    fixtures: [{ opponent: 'RIV', isHome: true, difficulty: 3, kickoffTime: '' }],
    ...overrides,
  };
}

function createPlayer(overrides: Partial<FplPlayer> = {}): FplPlayer {
  return {
    id: '1',
    firstName: 'Jordan',
    lastName: 'Example',
    fullName: 'Jordan Example',
    initials: 'JE',
    position: 'Midfielder',
    team: 'Example FC',
    performance: {
      minutes: 900,
      starts: 10,
      goals: 5,
      assists: 3,
      cleanSheets: 4,
      pointsPerGame: 5.2,
      form: 6,
      expectedGoalsPer90: 0.25,
      expectedAssistsPer90: 0.15,
      expectedGoalInvolvementsPer90: 0.4,
      expectedGoalsConcededPer90: 1,
      defensiveContributionsPer90: 0.1,
    },
    ...overrides,
  };
}
