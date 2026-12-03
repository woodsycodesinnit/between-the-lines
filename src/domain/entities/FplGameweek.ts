import { FplPlayer } from './FplPlayer';

export interface FplFixtureOpportunity {
  opponent: string;
  isHome: boolean;
  difficulty: number;
  kickoffTime: string;
}

export interface FplRecommendationCandidate {
  player: FplPlayer;
  teamId: number;
  teamShortName: string;
  price: number;
  officialExpectedPoints?: number;
  status: string;
  chanceOfPlaying: number | undefined;
  starts: number;
  completedGameweeks: number;
  fixtures: readonly FplFixtureOpportunity[];
}

export interface FplGameweek {
  number: number;
  name: string;
  deadline: string;
  candidates: readonly FplRecommendationCandidate[];
}

export type RecommendationConfidence = 'High' | 'Medium' | 'Low';

export interface FplRecommendation {
  candidate: FplRecommendationCandidate;
  projectedPoints: number;
  valuePerMillion: number;
  confidence: RecommendationConfidence;
  reasons: readonly string[];
}

export interface FplGameweekRecommendations {
  gameweek: FplGameweek;
  recommendations: readonly FplRecommendation[];
}
