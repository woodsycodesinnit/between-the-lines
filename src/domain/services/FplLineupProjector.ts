import {
  FplRecommendation,
  FplRecommendationCandidate,
} from '../entities/FplGameweek';

const formations = [
  [3, 4, 3],
  [3, 5, 2],
  [4, 4, 2],
  [4, 3, 3],
  [4, 5, 1],
  [5, 3, 2],
  [5, 4, 1],
  [5, 2, 3],
] as const;

export interface ProjectedFplLineup {
  formation: string;
  isComplete: boolean;
  goalkeeperSlots: number;
  defenderSlots: number;
  midfielderSlots: number;
  forwardSlots: number;
  goalkeepers: readonly FplRecommendationCandidate[];
  defenders: readonly FplRecommendationCandidate[];
  midfielders: readonly FplRecommendationCandidate[];
  forwards: readonly FplRecommendationCandidate[];
  bench: readonly FplRecommendationCandidate[];
}

export class FplLineupProjector {
  project(
    selectedPlayers: readonly FplRecommendationCandidate[],
    recommendations: readonly FplRecommendation[],
  ): ProjectedFplLineup {
    const playersByPosition = {
      Goalkeeper: sortByProjection(selectedPlayers.filter((player) => player.player.position === 'Goalkeeper'), recommendations),
      Defender: sortByProjection(selectedPlayers.filter((player) => player.player.position === 'Defender'), recommendations),
      Midfielder: sortByProjection(selectedPlayers.filter((player) => player.player.position === 'Midfielder'), recommendations),
      Forward: sortByProjection(selectedPlayers.filter((player) => player.player.position === 'Forward'), recommendations),
    };

    const bestLineup = formations
      .filter(([defenders, midfielders, forwards]) => (
        playersByPosition.Goalkeeper.length >= 1
        && playersByPosition.Defender.length >= defenders
        && playersByPosition.Midfielder.length >= midfielders
        && playersByPosition.Forward.length >= forwards
      ))
      .map(([defenderCount, midfielderCount, forwardCount]) => {
        const lineup = {
          goalkeepers: playersByPosition.Goalkeeper.slice(0, 1),
          defenders: playersByPosition.Defender.slice(0, defenderCount),
          midfielders: playersByPosition.Midfielder.slice(0, midfielderCount),
          forwards: playersByPosition.Forward.slice(0, forwardCount),
        };
        const projection = [
          ...lineup.goalkeepers,
          ...lineup.defenders,
          ...lineup.midfielders,
          ...lineup.forwards,
        ].reduce((total, player) => total + projectedPoints(player, recommendations), 0);

        return {
          ...lineup,
          formation: `${defenderCount}-${midfielderCount}-${forwardCount}`,
          projection,
        };
      })
      .sort((left, right) => right.projection - left.projection)[0];

    if (!bestLineup) {
      const goalkeepers = playersByPosition.Goalkeeper.slice(0, 1);
      const defenders = playersByPosition.Defender.slice(0, 4);
      const midfielders = playersByPosition.Midfielder.slice(0, 4);
      const forwards = playersByPosition.Forward.slice(0, 2);
      const startingIds = new Set([
        ...goalkeepers,
        ...defenders,
        ...midfielders,
        ...forwards,
      ].map((player) => player.player.id));

      return {
        formation: '4-4-2',
        isComplete: false,
        goalkeeperSlots: 1,
        defenderSlots: 4,
        midfielderSlots: 4,
        forwardSlots: 2,
        goalkeepers,
        defenders,
        midfielders,
        forwards,
        bench: selectedPlayers.filter((player) => !startingIds.has(player.player.id)),
      };
    }

    const startingIds = new Set([
      ...bestLineup.goalkeepers,
      ...bestLineup.defenders,
      ...bestLineup.midfielders,
      ...bestLineup.forwards,
    ].map((player) => player.player.id));

    return {
      formation: bestLineup.formation,
      isComplete: true,
      goalkeeperSlots: 1,
      defenderSlots: bestLineup.defenders.length,
      midfielderSlots: bestLineup.midfielders.length,
      forwardSlots: bestLineup.forwards.length,
      goalkeepers: bestLineup.goalkeepers,
      defenders: bestLineup.defenders,
      midfielders: bestLineup.midfielders,
      forwards: bestLineup.forwards,
      bench: selectedPlayers.filter((player) => !startingIds.has(player.player.id)),
    };
  }
}

function sortByProjection(
  players: readonly FplRecommendationCandidate[],
  recommendations: readonly FplRecommendation[],
): FplRecommendationCandidate[] {
  return [...players].sort(
    (left, right) => projectedPoints(right, recommendations) - projectedPoints(left, recommendations),
  );
}

function projectedPoints(
  candidate: FplRecommendationCandidate,
  recommendations: readonly FplRecommendation[],
): number {
  const recommendation = recommendations.find(
    (value) => value.candidate.player.id === candidate.player.id,
  );
  return recommendation?.projectedPoints ?? candidate.player.performance.pointsPerGame ?? 0;
}
