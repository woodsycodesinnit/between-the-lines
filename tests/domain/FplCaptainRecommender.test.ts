import { describe, expect, it } from 'vitest';
import {
  FplRecommendation,
  FplRecommendationCandidate,
} from '../../src/domain/entities/FplGameweek';
import { FplPlayer } from '../../src/domain/entities/FplPlayer';
import { FplCaptainRecommender } from '../../src/domain/services/FplCaptainRecommender';
import { FplLineupProjector } from '../../src/domain/services/FplLineupProjector';

describe('FPL captain recommender', () => {
  it('recommends the highest projected starter rather than a benched player', () => {
    const candidates = [
      ...Array.from({ length: 2 }, (_, index) => createCandidate(`gk${index}`, 'Goalkeeper')),
      ...Array.from({ length: 4 }, (_, index) => createCandidate(`def${index}`, 'Defender')),
      ...Array.from({ length: 3 }, (_, index) => createCandidate(`mid${index}`, 'Midfielder')),
      ...Array.from({ length: 3 }, (_, index) => createCandidate(`fwd${index}`, 'Forward')),
    ];
    const recommendations = candidates.map((candidate) => {
      const points = candidate.player.id === 'gk1'
        ? 1
        : candidate.player.position === 'Forward'
          ? 9
          : 5;
      return createRecommendation(candidate, points);
    });
    const lineup = new FplLineupProjector().project(candidates, recommendations);

    const captain = new FplCaptainRecommender().recommend(lineup, recommendations);

    expect(lineup.bench.map((candidate) => candidate.player.id)).toContain('gk1');
    expect(captain?.candidate.player.id).not.toBe('gk1');
    expect(captain?.candidate.player.position).toBe('Forward');
  });

  it('does not recommend a captain before a complete formation is available', () => {
    const candidate = createCandidate('keeper', 'Goalkeeper');
    const recommendation = createRecommendation(candidate, 5);

    expect(new FplCaptainRecommender().recommend({
      formation: '4-4-2',
      isComplete: false,
      goalkeeperSlots: 1,
      defenderSlots: 4,
      midfielderSlots: 4,
      forwardSlots: 2,
      goalkeepers: [candidate],
      defenders: [],
      midfielders: [],
      forwards: [],
      bench: [],
    }, [recommendation])).toBeUndefined();
  });
});

function createCandidate(id: string, position: FplPlayer['position']): FplRecommendationCandidate {
  return {
    player: {
      id,
      firstName: 'Player',
      lastName: id,
      fullName: id,
      initials: id.slice(0, 2).toUpperCase(),
      position,
      team: 'Newcastle',
      performance: {},
    },
    teamId: 1,
    teamShortName: 'NEW',
    price: 5,
    status: 'a',
    chanceOfPlaying: 100,
    starts: 10,
    completedGameweeks: 10,
    fixtures: [],
  };
}

function createRecommendation(
  candidate: FplRecommendationCandidate,
  projectedPoints: number,
): FplRecommendation {
  return {
    candidate,
    projectedPoints,
    valuePerMillion: projectedPoints / candidate.price,
    confidence: 'Medium',
    reasons: [],
  };
}
