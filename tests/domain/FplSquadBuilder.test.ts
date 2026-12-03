import { describe, expect, it } from 'vitest';
import { FplRecommendationCandidate } from '../../src/domain/entities/FplGameweek';
import { FplPlayer } from '../../src/domain/entities/FplPlayer';
import { FplSquadBuilder } from '../../src/domain/services/FplSquadBuilder';

describe('FPL squad builder', () => {
  const builder = new FplSquadBuilder();

  it('enforces positional squad limits', () => {
    const players = [
      createCandidate('gk1', 'Goalkeeper', 1),
      createCandidate('gk2', 'Goalkeeper', 2),
      createCandidate('gk3', 'Goalkeeper', 3),
    ];

    const one = builder.addPlayer([], players[0], players);
    const two = builder.addPlayer(one.success ? one.playerIds : [], players[1], players);
    const three = builder.addPlayer(two.success ? two.playerIds : [], players[2], players);

    expect(three).toEqual({
      success: false,
      message: 'Your squad can have only 2 goalkeepers.',
    });
  });

  it('enforces the budget and club limit', () => {
    const players = [
      createCandidate('one', 'Midfielder', 1, 40),
      createCandidate('two', 'Defender', 1, 30),
      createCandidate('three', 'Forward', 1, 25),
      createCandidate('four', 'Goalkeeper', 1, 6),
      createCandidate('five', 'Goalkeeper', 2, 6),
    ];
    const ids = players.slice(0, 3).map((player) => player.player.id);

    expect(builder.addPlayer(ids, players[3], players)).toMatchObject({
      success: false,
      message: 'Your squad can have at most 3 players from one club.',
    });
    const expensivePlayer = createCandidate('expensive', 'Defender', 2, 65);
    const budgetPool = [players[0], expensivePlayer];
    expect(builder.addPlayer([players[0].player.id], expensivePlayer, budgetPool, 100))
      .toMatchObject({
        success: false,
        message: 'This player would take your squad over the £100.0m budget.',
      });
    expect(builder.addPlayer([players[0].player.id], expensivePlayer, budgetPool).success)
      .toBe(true);
  });

  it('adds and removes a valid player', () => {
    const candidate = createCandidate('pick', 'Forward', 1, 8);
    const added = builder.addPlayer([], candidate, [candidate]);

    expect(added).toEqual({ success: true, playerIds: ['pick'] });
    expect(builder.removePlayer(['pick', 'other'], 'pick')).toEqual(['other']);
  });

  it('accepts a squad at exactly the budget limit using tenths', () => {
    const goalkeeper = createCandidate('keeper', 'Goalkeeper', 1, 50.1);
    const forward = createCandidate('striker', 'Forward', 2, 49.9);
    const players = [goalkeeper, forward];
    const first = builder.addPlayer([], goalkeeper, players);

    expect(first.success).toBe(true);
    expect(builder.addPlayer(first.success ? first.playerIds : [], forward, players, 100))
      .toEqual({ success: true, playerIds: ['keeper', 'striker'] });
  });
});

function createCandidate(
  id: string,
  position: FplPlayer['position'],
  teamId: number,
  price = 7,
): FplRecommendationCandidate {
  return {
    player: {
      id,
      firstName: 'Player',
      lastName: id,
      fullName: `Player ${id}`,
      initials: 'PL',
      position,
      team: `Club ${teamId}`,
      performance: {},
    },
    teamId,
    teamShortName: `C${teamId}`,
    price,
    status: 'a',
    chanceOfPlaying: 100,
    starts: 10,
    completedGameweeks: 10,
    fixtures: [{ opponent: 'RIV', isHome: true, difficulty: 3, kickoffTime: '' }],
  };
}
