import {
  FplGameweek,
  FplGameweekRecommendations,
  FplRecommendation,
  FplRecommendationCandidate,
  RecommendationConfidence,
} from '../entities/FplGameweek';

const goalPointsByPosition = {
  Goalkeeper: 6,
  Defender: 6,
  Midfielder: 5,
  Forward: 4,
  Other: 4,
} as const;

const cleanSheetPointsByPosition = {
  Goalkeeper: 4,
  Defender: 4,
  Midfielder: 1,
  Forward: 0,
  Other: 0,
} as const;

export class FplRecommendationModel {
  recommend(gameweek: FplGameweek): FplGameweekRecommendations {
    const recommendations = gameweek.candidates
      .filter((candidate) => candidate.fixtures.length > 0 && availabilityFactor(candidate) > 0)
      .map((candidate) => this.scoreCandidate(candidate))
      .filter((recommendation) => recommendation.projectedPoints > 0)
      .sort((left, right) => right.projectedPoints - left.projectedPoints);

    return { gameweek, recommendations };
  }

  private scoreCandidate(candidate: FplRecommendationCandidate): FplRecommendation {
    const performance = candidate.player.performance;
    const pointsPerGame = performance?.pointsPerGame ?? 0;
    const form = performance?.form ?? pointsPerGame;
    const recentBaseline = pointsPerGame * 0.55 + form * 0.45;
    const startRate = candidate.completedGameweeks > 0
      ? clamp(candidate.starts / candidate.completedGameweeks, 0, 1)
      : 0;
    const averageMinutesPerStart = candidate.starts > 0
      ? (performance?.minutes ?? 0) / candidate.starts
      : 0;
    const averageMinutesPerGameweek = candidate.completedGameweeks > 0
      ? (performance?.minutes ?? 0) / candidate.completedGameweeks
      : 0;
    const expectedMinutes = clamp(
      startRate * Math.min(90, averageMinutesPerStart)
        + (1 - startRate) * Math.min(25, averageMinutesPerGameweek),
      0,
      90,
    );
    const availability = availabilityFactor(candidate);
    const minutesFactor = Math.min(1, expectedMinutes / 70);
    const baseProjection = recentBaseline * minutesFactor * availability;
    const underlyingProjection = this.underlyingProjection(candidate, expectedMinutes);
    const hasUnderlyingData = performance?.expectedGoalsPer90 !== undefined
      || performance?.expectedAssistsPer90 !== undefined
      || performance?.expectedGoalsConcededPer90 !== undefined
      || performance?.cleanSheets !== undefined;
    const blendedProjection = hasUnderlyingData
      ? baseProjection * 0.7 + underlyingProjection * availability * 0.3
      : baseProjection;
    const projectedPoints = blendedProjection * candidate.fixtures.reduce(
      (total, fixture) => total + fixtureMultiplierFor(fixture.difficulty, fixture.isHome),
      0,
    );
    const roundedProjection = roundToOneDecimal(projectedPoints);

    return {
      candidate,
      projectedPoints: roundedProjection,
      valuePerMillion: roundToOneDecimal(roundedProjection / Math.max(candidate.price, 0.1)),
      confidence: getConfidence(candidate, availability),
      reasons: buildReasons(candidate, expectedMinutes),
    };
  }

  private underlyingProjection(candidate: FplRecommendationCandidate, expectedMinutes: number): number {
    const performance = candidate.player.performance;
    const position = candidate.player.position;
    const minutesFactor = expectedMinutes / 90;
    const expectedGoalsPer90 = performance?.expectedGoalsPer90 ?? 0;
    const expectedAssistsPer90 = performance?.expectedAssistsPer90 ?? 0;
    const expectedGoalInvolvementsPer90 = performance?.expectedGoalInvolvementsPer90 ?? 0;
    const hasSeparateExpectedMetrics = performance?.expectedGoalsPer90 !== undefined
      || performance?.expectedAssistsPer90 !== undefined;
    const attackPointsPer90 = hasSeparateExpectedMetrics
      ? expectedGoalsPer90 * goalPointsByPosition[position] + expectedAssistsPer90 * 3
      : expectedGoalInvolvementsPer90 * 4;
    const cleanSheetRate = candidate.completedGameweeks > 0
      ? (performance?.cleanSheets ?? 0) / candidate.completedGameweeks
      : 0;
    const expectedGoalsConcededPer90 = performance?.expectedGoalsConcededPer90;
    const xgCleanSheetProbability = expectedGoalsConcededPer90 === undefined
      ? cleanSheetRate
      : Math.exp(-expectedGoalsConcededPer90 * minutesFactor);
    const cleanSheetProbability = expectedGoalsConcededPer90 === undefined
      ? cleanSheetRate
      : cleanSheetRate * 0.5 + xgCleanSheetProbability * 0.5;
    const defensivePointsPer90 = performance?.defensiveContributionsPer90 ?? 0;
    const cleanSheetProjection = cleanSheetProbability * cleanSheetPointsByPosition[position];

    return (
      attackPointsPer90 * minutesFactor
      + cleanSheetProjection * minutesFactor
      + defensivePointsPer90 * minutesFactor * 0.1
    );
  }
}

function availabilityFactor(candidate: FplRecommendationCandidate): number {
  if (candidate.chanceOfPlaying === 0) {
    return 0;
  }
  if (candidate.status === 'a') {
    return (candidate.chanceOfPlaying ?? 100) / 100;
  }
  if (candidate.status === 'd') {
    return Math.min((candidate.chanceOfPlaying ?? 50) / 100, 0.5);
  }
  if (['i', 'u', 's', 'n'].includes(candidate.status)) {
    return 0;
  }
  return (candidate.chanceOfPlaying ?? 50) / 100;
}

function fixtureMultiplierFor(difficulty: number, isHome: boolean): number {
  const difficultyAdjustment = (3 - clamp(difficulty, 1, 5)) * 0.05;
  return clamp(1 + difficultyAdjustment + (isHome ? 0.03 : -0.03), 0.8, 1.2);
}

function getConfidence(
  candidate: FplRecommendationCandidate,
  availability: number,
): RecommendationConfidence {
  const sampleConfidence: RecommendationConfidence = candidate.starts >= 8
    ? 'High'
    : candidate.starts >= 4
      ? 'Medium'
      : 'Low';
  if (availability < 0.5) {
    return 'Low';
  }
  if (availability < 0.8 && sampleConfidence === 'High') {
    return 'Medium';
  }
  return sampleConfidence;
}

function buildReasons(
  candidate: FplRecommendationCandidate,
  expectedMinutes: number,
): string[] {
  const performance = candidate.player.performance;
  const fixture = candidate.fixtures[0];
  const reasons = [
    `Form ${formatMetric(performance?.form)} · ${formatMetric(performance?.pointsPerGame)} pts/game`,
    `~${Math.round(expectedMinutes)} expected minutes`,
  ];

  if (performance?.expectedGoalInvolvementsPer90 !== undefined) {
    reasons.push(`xGI/90 ${performance.expectedGoalInvolvementsPer90.toFixed(2)}`);
  }
  if (fixture) {
    reasons.push(`vs ${fixture.opponent} (${fixture.isHome ? 'H' : 'A'}) · FDR ${fixture.difficulty}/5`);
  }
  if (candidate.chanceOfPlaying !== undefined && candidate.chanceOfPlaying < 100) {
    reasons.push(`${candidate.chanceOfPlaying}% chance of playing`);
  }
  return reasons;
}

function formatMetric(value: number | undefined): string {
  return value === undefined ? 'n/a' : value.toFixed(1);
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}
