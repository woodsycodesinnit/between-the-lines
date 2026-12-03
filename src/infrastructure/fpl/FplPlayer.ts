export interface FplElement {
  id: number;
  first_name: string;
  second_name: string;
  web_name: string;
  team: number;
  element_type: number;
  status: string;
  now_cost: number;
  chance_of_playing_next_round?: number | null;
  ep_next?: string | null;
  minutes?: number;
  starts?: number;
  goals_scored?: number;
  assists?: number;
  clean_sheets?: number;
  points_per_game?: string | null;
  form?: string | null;
  expected_goals_per_90?: string | null;
  expected_assists_per_90?: string | null;
  expected_goal_involvements_per_90?: string | null;
  expected_goals_conceded_per_90?: string | null;
  defensive_contribution_per_90?: string | null;
}

export interface FplTeam {
  id: number;
  name: string;
  short_name: string;
}

export interface FplElementType {
  id: number;
  singular_name: string;
}

export interface FplEvent {
  id: number;
  name: string;
  deadline_time: string;
  finished: boolean;
  is_next: boolean;
}

export interface FplFixture {
  event: number | null;
  team_h: number;
  team_a: number;
  team_h_difficulty: number;
  team_a_difficulty: number;
  kickoff_time: string | null;
}

export interface FplBootstrapResponse {
  elements: FplElement[];
  teams: FplTeam[];
  element_types: FplElementType[];
  events: FplEvent[];
}

export interface FplGameweekResponse extends FplBootstrapResponse {
  event: Pick<FplEvent, 'id' | 'name' | 'deadline_time'>;
  fixtures: FplFixture[];
}
