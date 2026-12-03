import { describe, expect, it } from 'vitest';
import { FplElement, FplBootstrapResponse } from '../../src/infrastructure/fpl/FplPlayer';
import { mapFplPlayer } from '../../src/infrastructure/fpl/FplPlayerMapper';

describe('FPL player mapper', () => {
  it('maps current-season identity and FPL metrics without treating starts as appearances', () => {
    const element: FplElement = {
      id: 21,
      first_name: 'Jordan',
      second_name: 'Example',
      web_name: 'J Example',
      team: 1,
      element_type: 3,
      status: 'a',
      now_cost: 72,
      starts: 17,
      minutes: 1500,
      goals_scored: 8,
      assists: 4,
      expected_goals_per_90: '0.20',
      expected_assists_per_90: '0.08',
      points_per_game: '5.6',
      form: '6.1',
    };
    const data: Pick<FplBootstrapResponse, 'teams' | 'element_types'> = {
      teams: [{ id: 1, name: 'Example FC', short_name: 'EXM' }],
      element_types: [{ id: 3, singular_name: 'Midfielder' }],
    };

    const player = mapFplPlayer(element, data.teams, data.element_types);

    expect(player.id).toBe('21');
    expect(player.fullName).toBe('Jordan Example');
    expect(player.initials).toBe('JE');
    expect(player.position).toBe('Midfielder');
    expect(player.team).toBe('Example FC');
    expect(player.performance.starts).toBe(17);
    expect(player.performance.expectedGoalsPer90).toBe(0.2);
    expect(player.performance.expectedAssistsPer90).toBe(0.08);
    expect(player.performance.form).toBe(6.1);
  });
});
