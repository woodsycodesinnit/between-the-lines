import { describe, expect, it } from 'vitest';
import {
  FplRecommendation,
  FplRecommendationCandidate,
} from '../../src/domain/entities/FplGameweek';
import { FplPlayer } from '../../src/domain/entities/FplPlayer';
import { FplPickHighlighter } from '../../src/domain/services/FplPickHighlighter';

describe('FPL pick highlighter', () => {
  it('ranks model and FPL xPts picks separately and identifies overlap', () => {
    const candidates = [
      createCandidate('A', 9),
      createCandidate('B', 8),
      createCandidate('C', 7),
      createCandidate('D', 6),
    ];
    const recommendations = [
      createRecommendation(candidates[0], 10),
      createRecommendation(candidates[1], 9),
      createRecommendation(candidates[2], 8),
      createRecommendation(candidates[3], 7),
    ];

    const highlights = new FplPickHighlighter().highlight(candidates, recommendations);

    expect([...highlights.modelRanks.keys()]).toEqual(['A', 'B', 'C']);
    expect([...highlights.officialRanks.keys()]).toEqual(['A', 'B', 'C']);
    expect(highlights.modelRanks.get('A')).toBe(1);
    expect(highlights.officialRanks.get('A')).toBe(1);
    expect(highlights.modelRanks.has('D')).toBe(false);
    expect(highlights.officialRanks.has('D')).toBe(false);
  });

  it('can identify an FPL-only pick when its xPts ranking differs from the model', () => {
    const candidates = [
      createCandidate('A', 10),
      createCandidate('B', 9),
      createCandidate('C', 8),
      createCandidate('D', 11),
    ];
    const recommendations = [
      createRecommendation(candidates[0], 12),
      createRecommendation(candidates[1], 11),
      createRecommendation(candidates[2], 10),
      createRecommendation(candidates[3], 9),
    ];

    const highlights = new FplPickHighlighter().highlight(candidates, recommendations);

    expect(highlights.modelRanks.has('D')).toBe(false);
    expect(highlights.officialRanks.get('D')).toBe(1);
  });
});

function createCandidate(id: string, officialExpectedPoints: number): FplRecommendationCandidate {
  return {
    player: {
      id,
      firstName: 'Player',
      lastName: id,
      fullName: id,
      initials: id,
      position: 'Midfielder',
      team: 'Newcastle',
      performance: {},
    },
    teamId: 1,
    teamShortName: 'NEW',
    price: 5,
    officialExpectedPoints,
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
