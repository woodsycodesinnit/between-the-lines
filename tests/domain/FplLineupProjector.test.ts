import { describe, expect, it } from 'vitest';
import {
  FplRecommendation,
  FplRecommendationCandidate,
} from '../../src/domain/entities/FplGameweek';
import { FplPlayer } from '../../src/domain/entities/FplPlayer';
import { FplLineupProjector } from '../../src/domain/services/FplLineupProjector';

describe('FPL lineup projector', () => {
  const projector = new FplLineupProjector();

  it('chooses a legal projection-led formation and places remaining picks on the bench', () => {
    const candidates = [
      ...Array.from({ length: 2 }, (_, index) => createCandidate(`gk${index}`, 'Goalkeeper')),
      ...Array.from({ length: 4 }, (_, index) => createCandidate(`def${index}`, 'Defender')),
      ...Array.from({ length: 3 }, (_, index) => createCandidate(`mid${index}`, 'Midfielder')),
      ...Array.from({ length: 3 }, (_, index) => createCandidate(`fwd${index}`, 'Forward')),
    ];
    const recommendations = candidates.map((candidate) => (
      createRecommendation(candidate, candidate.player.position === 'Forward' ? 8 : 4)
    ));

    const lineup = projector.project(candidates, recommendations);

    expect(lineup.formation).toBe('4-3-3');
    expect(lineup.isComplete).toBe(true);
    expect(lineup.goalkeepers).toHaveLength(1);
    expect(lineup.defenders).toHaveLength(4);
    expect(lineup.midfielders).toHaveLength(3);
    expect(lineup.forwards).toHaveLength(3);
    expect(lineup.bench).toHaveLength(1);
  });

  it('defaults to 4-4-2 and benches extra picks while the user builds a legal eleven', () => {
    const candidates = [
      createCandidate('keeper', 'Goalkeeper'),
      ...Array.from({ length: 3 }, (_, index) => createCandidate(`def${index}`, 'Defender')),
      ...Array.from({ length: 2 }, (_, index) => createCandidate(`mid${index}`, 'Midfielder')),
      ...Array.from({ length: 3 }, (_, index) => createCandidate(`fwd${index}`, 'Forward')),
    ];
    const lineup = projector.project(candidates, []);

    expect(lineup.formation).toBe('4-4-2');
    expect(lineup.isComplete).toBe(false);
    expect(lineup.goalkeepers).toHaveLength(1);
    expect(lineup.defenders).toHaveLength(3);
    expect(lineup.midfielders).toHaveLength(2);
    expect(lineup.forwards).toHaveLength(2);
    expect(lineup.bench.map((candidate) => candidate.player.id)).toContain('fwd2');
  });

  it('shows empty 4-4-2 slots before any players are selected', () => {
    const lineup = projector.project([], []);

    expect(lineup.formation).toBe('4-4-2');
    expect(lineup.goalkeeperSlots).toBe(1);
    expect(lineup.defenderSlots).toBe(4);
    expect(lineup.midfielderSlots).toBe(4);
    expect(lineup.forwardSlots).toBe(2);
    expect(lineup.bench).toHaveLength(0);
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
