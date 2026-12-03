import { FplRecommendationCandidate } from '../entities/FplGameweek';
import { FplPosition } from '../entities/FplPlayer';

export const FPL_SQUAD_SIZE = 15;
export const FPL_SQUAD_BUDGET = 100;
export const FPL_MAX_PLAYERS_PER_TEAM = 3;

const positionLimits: Record<FplPosition, number> = {
  Goalkeeper: 2,
  Defender: 5,
  Midfielder: 5,
  Forward: 3,
  Other: 0,
};

export type SquadSelectionResult =
  | { success: true; playerIds: readonly string[] }
  | { success: false; message: string };

export class FplSquadBuilder {
  addPlayer(
    selectedPlayerIds: readonly string[],
    candidate: FplRecommendationCandidate,
    playerPool: readonly FplRecommendationCandidate[],
    budgetLimit?: number,
  ): SquadSelectionResult {
    if (selectedPlayerIds.includes(candidate.player.id)) {
      return { success: false, message: 'This player is already in your squad.' };
    }
    if (selectedPlayerIds.length >= FPL_SQUAD_SIZE) {
      return { success: false, message: 'Your squad already has 15 players.' };
    }

    const selectedPlayers = selectedPlayerIds
      .map((id) => playerPool.find((player) => player.player.id === id))
      .filter((player): player is FplRecommendationCandidate => player !== undefined);
    const positionCount = selectedPlayers.filter(
      (player) => player.player.position === candidate.player.position,
    ).length;
    if (positionCount >= positionLimits[candidate.player.position]) {
      return {
        success: false,
        message: `Your squad can have only ${positionLimits[candidate.player.position]} ${candidate.player.position.toLowerCase()}s.`,
      };
    }

    const teamCount = selectedPlayers.filter((player) => player.teamId === candidate.teamId).length;
    if (teamCount >= FPL_MAX_PLAYERS_PER_TEAM) {
      return { success: false, message: 'Your squad can have at most 3 players from one club.' };
    }

    if (budgetLimit !== undefined) {
      if (!Number.isFinite(budgetLimit) || budgetLimit < 0) {
        return { success: false, message: 'Enter a valid squad budget.' };
      }

      const currentCostTenths = selectedPlayers.reduce(
        (total, player) => total + Math.round(player.price * 10),
        0,
      );
      if (currentCostTenths + Math.round(candidate.price * 10) > Math.round(budgetLimit * 10)) {
        return {
          success: false,
          message: `This player would take your squad over the £${budgetLimit.toFixed(1)}m budget.`,
        };
      }
    }

    return {
      success: true,
      playerIds: [...selectedPlayerIds, candidate.player.id],
    };
  }

  removePlayer(selectedPlayerIds: readonly string[], playerId: string): readonly string[] {
    return selectedPlayerIds.filter((selectedId) => selectedId !== playerId);
  }
}
