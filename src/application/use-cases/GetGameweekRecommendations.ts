import { FplGameweekRecommendations } from '../../domain/entities/FplGameweek';
import { FplGameweekRepository } from '../../domain/repositories/FplGameweekRepository';
import { FplRecommendationModel } from '../../domain/services/FplRecommendationModel';

export class GetGameweekRecommendations {
  constructor(
    private readonly repository: FplGameweekRepository,
    private readonly model: FplRecommendationModel,
  ) {}

  async execute(): Promise<FplGameweekRecommendations> {
    const gameweek = await this.repository.getUpcomingGameweek();
    return this.model.recommend(gameweek);
  }
}
