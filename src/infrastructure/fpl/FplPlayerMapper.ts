import { FplPlayer as DomainFplPlayer, FplPosition } from '../../domain/entities/FplPlayer';
import { FplElement, FplBootstrapResponse } from './FplPlayer';

export function mapFplPlayer(
  element: FplElement,
  teams: FplBootstrapResponse['teams'],
  elementTypes: FplBootstrapResponse['element_types'],
): DomainFplPlayer {
  const [fallbackFirstName, ...fallbackLastName] = element.web_name.trim().split(/\s+/);
  const firstName = element.first_name.trim() || fallbackFirstName || 'Unknown';
  const lastName = element.second_name.trim() || fallbackLastName.join(' ') || 'Player';
  const elementType = elementTypes.find((type) => type.id === element.element_type);
  const team = teams.find((candidate) => candidate.id === element.team);
  return {
    id: String(element.id),
    firstName,
    lastName,
    fullName: `${firstName} ${lastName}`,
    initials: `${firstName[0]}${lastName[0]}`.toUpperCase(),
    position: toPlayerPosition(elementType?.singular_name),
    team: team?.name || 'Unknown team',
    performance: {
      minutes: parseCount(element.minutes),
      starts: parseCount(element.starts),
      goals: parseCount(element.goals_scored),
      assists: parseCount(element.assists),
      cleanSheets: parseCount(element.clean_sheets),
      pointsPerGame: parseOptionalNumber(element.points_per_game),
      form: parseOptionalNumber(element.form),
      expectedGoalsPer90: parseOptionalNumber(element.expected_goals_per_90),
      expectedAssistsPer90: parseOptionalNumber(element.expected_assists_per_90),
      expectedGoalInvolvementsPer90: parseOptionalNumber(element.expected_goal_involvements_per_90),
      expectedGoalsConcededPer90: parseOptionalNumber(element.expected_goals_conceded_per_90),
      defensiveContributionsPer90: parseOptionalNumber(element.defensive_contribution_per_90),
    },
  };
}

function toPlayerPosition(position: string | undefined): FplPosition {
  switch (position?.toLowerCase()) {
    case 'goalkeeper':
      return 'Goalkeeper';
    case 'defender':
      return 'Defender';
    case 'midfielder':
      return 'Midfielder';
    case 'forward':
      return 'Forward';
    default:
      return 'Other';
  }
}

function parseOptionalNumber(value: string | number | null | undefined): number | undefined {
  if (value === null || value === undefined || value === '') {
    return undefined;
  }

  const parsedValue = typeof value === 'number' ? value : Number.parseFloat(value);
  return Number.isFinite(parsedValue) && parsedValue >= 0 ? parsedValue : undefined;
}

function parseCount(value: number | undefined): number | undefined {
  return value !== undefined && Number.isSafeInteger(value) && value >= 0
    ? value
    : undefined;
}
