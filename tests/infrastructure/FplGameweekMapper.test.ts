import { describe, expect, it } from 'vitest';
import { FplGameweekResponse } from '../../src/infrastructure/fpl/FplPlayer';
import { mapFplGameweek } from '../../src/infrastructure/fpl/FplGameweekMapper';

describe('FPL Gameweek mapper', () => {
  it('joins a player to their opponent and correct home/away fixture difficulty', () => {
    const response: FplGameweekResponse = {
      event: {
        id: 14,
        name: 'Gameweek 14',
        deadline_time: '2026-12-05T11:00:00Z',
      },
      events: [{
        id: 13,
        name: 'Gameweek 13',
        deadline_time: '2026-12-01T18:30:00Z',
        finished: true,
        is_next: false,
      }],
      elements: [{
        id: 21,
        first_name: 'Jordan',
        second_name: 'Example',
        web_name: 'Jordan',
        team: 1,
        element_type: 3,
        status: 'a',
        now_cost: 72,
        ep_next: '5.4',
        starts: 10,
        minutes: 850,
        points_per_game: '5.2',
        form: '6.0',
      }],
      teams: [
        { id: 1, name: 'Example FC', short_name: 'EXM' },
        { id: 2, name: 'Rival FC', short_name: 'RIV' },
      ],
      element_types: [{ id: 3, singular_name: 'Midfielder' }],
      fixtures: [{
        event: 14,
        team_h: 1,
        team_a: 2,
        team_h_difficulty: 2,
        team_a_difficulty: 4,
        kickoff_time: '2026-12-05T12:30:00Z',
      }],
    };

    const gameweek = mapFplGameweek(response);
    const candidate = gameweek.candidates[0];

    expect(gameweek.number).toBe(14);
    expect(gameweek.deadline).toBe('2026-12-05T11:00:00Z');
    expect(candidate.teamShortName).toBe('EXM');
    expect(candidate.price).toBe(7.2);
    expect(candidate.officialExpectedPoints).toBe(5.4);
    expect(candidate.completedGameweeks).toBe(1);
    expect(candidate.fixtures).toEqual([{
      opponent: 'RIV',
      isHome: true,
      difficulty: 2,
      kickoffTime: '2026-12-05T12:30:00Z',
    }]);
  });
});
