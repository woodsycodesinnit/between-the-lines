import { FplRecommendation } from '../entities/FplGameweek';
import { ProjectedFplLineup } from './FplLineupProjector';

export class FplCaptainRecommender {
  recommend(
    lineup: ProjectedFplLineup,
    recommendations: readonly FplRecommendation[],
  ): FplRecommendation | undefined {
    if (!lineup.isComplete) {
      return undefined;
    }

    const startingPlayerIds = new Set([
      ...lineup.goalkeepers,
      ...lineup.defenders,
      ...lineup.midfielders,
      ...lineup.forwards,
    ].map((candidate) => candidate.player.id));

    return recommendations
      .filter((recommendation) => startingPlayerIds.has(recommendation.candidate.player.id))
      .sort((left, right) => right.projectedPoints - left.projectedPoints)[0];
  }
}
