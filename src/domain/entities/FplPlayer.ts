export type FplPosition = 'Goalkeeper' | 'Defender' | 'Midfielder' | 'Forward' | 'Other';

export interface FplPlayerPerformance {
  minutes?: number;
  starts?: number;
  goals?: number;
  assists?: number;
  cleanSheets?: number;
  pointsPerGame?: number;
  form?: number;
  expectedGoalsPer90?: number;
  expectedAssistsPer90?: number;
  expectedGoalInvolvementsPer90?: number;
  expectedGoalsConcededPer90?: number;
  defensiveContributionsPer90?: number;
}

export interface FplPlayer {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  initials: string;
  position: FplPosition;
  team: string;
  performance: FplPlayerPerformance;
}
