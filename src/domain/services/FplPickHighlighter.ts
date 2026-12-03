import {
  FplRecommendation,
  FplRecommendationCandidate,
} from '../entities/FplGameweek';
import { FplPosition } from '../entities/FplPlayer';

const positions: readonly FplPosition[] = ['Goalkeeper', 'Defender', 'Midfielder', 'Forward'];
const picksPerPosition = 3;

export interface FplPickHighlights {
  modelRanks: ReadonlyMap<string, number>;
  officialRanks: ReadonlyMap<string, number>;
}

export class FplPickHighlighter {
  highlight(
    candidates: readonly FplRecommendationCandidate[],
    recommendations: readonly FplRecommendation[],
  ): FplPickHighlights {
    const modelRanks = new Map<string, number>();
    const officialRanks = new Map<string, number>();

    for (const position of positions) {
      recommendations
        .filter((recommendation) => recommendation.candidate.player.position === position)
        .sort((left, right) => (
          right.projectedPoints - left.projectedPoints
          || left.candidate.player.fullName.localeCompare(right.candidate.player.fullName)
        ))
        .slice(0, picksPerPosition)
        .forEach((recommendation, index) => {
          modelRanks.set(recommendation.candidate.player.id, index + 1);
        });

      candidates
        .filter((candidate) => (
          candidate.player.position === position
          && candidate.officialExpectedPoints !== undefined
          && candidate.officialExpectedPoints > 0
        ))
        .sort((left, right) => (
          (right.officialExpectedPoints ?? 0) - (left.officialExpectedPoints ?? 0)
          || left.player.fullName.localeCompare(right.player.fullName)
        ))
        .slice(0, picksPerPosition)
        .forEach((candidate, index) => {
          officialRanks.set(candidate.player.id, index + 1);
        });
    }

    return { modelRanks, officialRanks };
  }
}
