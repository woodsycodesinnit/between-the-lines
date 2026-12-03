import { GetGameweekRecommendations } from '../application/use-cases/GetGameweekRecommendations';
import { FplGameweekRepository } from '../infrastructure/repositories/FplGameweekRepository';
import { FplRecommendationModel } from '../domain/services/FplRecommendationModel';
import { AppDependencies } from './AppDependencies';
import { ApiDiscussionBoardClient } from '../infrastructure/repositories/ApiDiscussionBoardClient';
import { ApiIdentityProvider } from '../infrastructure/repositories/ApiIdentityProvider';
import { ApiFplForecastAccuracyClient } from '../infrastructure/repositories/ApiFplForecastAccuracyClient';

export function createAppDependencies(): AppDependencies {
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL;

  return {
    getGameweekRecommendations: new GetGameweekRecommendations(
      new FplGameweekRepository(apiBaseUrl),
      new FplRecommendationModel(),
    ),
    discussionBoardClient: new ApiDiscussionBoardClient(apiBaseUrl),
    identityProvider: new ApiIdentityProvider(apiBaseUrl),
    forecastAccuracyClient: new ApiFplForecastAccuracyClient(apiBaseUrl),
  };
}
