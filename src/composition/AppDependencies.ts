import { GetGameweekRecommendations } from '../application/use-cases/GetGameweekRecommendations';
import { DiscussionBoardClient } from '../domain/repositories/DiscussionBoardClient';
import { IdentityProvider } from '../domain/repositories/IdentityProvider';
import { FplForecastAccuracyClient } from '../domain/repositories/FplForecastAccuracyClient';

export interface AppDependencies {
  getGameweekRecommendations: GetGameweekRecommendations;
  discussionBoardClient: DiscussionBoardClient;
  identityProvider: IdentityProvider;
  forecastAccuracyClient: FplForecastAccuracyClient;
}
