import { useEffect, useId, useMemo, useState } from 'react';
import {
  FplGameweekRecommendations,
  FplRecommendationCandidate,
} from '../../domain/entities/FplGameweek';
import { FplPosition } from '../../domain/entities/FplPlayer';
import { FplCaptainRecommender } from '../../domain/services/FplCaptainRecommender';
import { FplLineupProjector, ProjectedFplLineup } from '../../domain/services/FplLineupProjector';
import { FplPickHighlighter } from '../../domain/services/FplPickHighlighter';
import {
  FplSquadBuilder,
  FPL_SQUAD_BUDGET,
  FPL_SQUAD_SIZE,
} from '../../domain/services/FplSquadBuilder';
import { ClubShirtIcon } from './ClubShirtIcon';
import { PlayerDetailsDialog } from './PlayerDetailsDialog';

interface Props {
  data: FplGameweekRecommendations;
}

type PositionFilter = 'All' | FplPosition;

interface ManagerDraft {
  teamName: string;
  playerIds: string[];
  budgetEnabled: boolean;
  budgetLimit: string;
}

interface DraftLoadResult {
  draft: ManagerDraft;
  error?: string;
}

const storageKey = 'between-the-lines-manager-squad';
const visiblePlayerLimit = 24;
const defaultBudgetLimit = FPL_SQUAD_BUDGET.toFixed(1);
const positions: Array<{ value: FplPosition; label: string; shortLabel: string; limit: number }> = [
  { value: 'Goalkeeper', label: 'Goalkeepers', shortLabel: 'GK', limit: 2 },
  { value: 'Defender', label: 'Defenders', shortLabel: 'DEF', limit: 5 },
  { value: 'Midfielder', label: 'Midfielders', shortLabel: 'MID', limit: 5 },
  { value: 'Forward', label: 'Forwards', shortLabel: 'FWD', limit: 3 },
];
const positionFilters: PositionFilter[] = ['All', ...positions.map((position) => position.value)];
const positionFilterLabels: Record<PositionFilter, string> = {
  All: 'All',
  Goalkeeper: 'GK',
  Defender: 'DEF',
  Midfielder: 'MID',
  Forward: 'FWD',
  Other: 'Other',
};

export function FplManagerPicker({ data }: Props) {
  const [storedDraft] = useState<DraftLoadResult>(loadDraft);
  const [draft, setDraft] = useState(storedDraft.draft);
  const [storageError, setStorageError] = useState(storedDraft.error);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [positionFilter, setPositionFilter] = useState<PositionFilter>('All');
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(visiblePlayerLimit);
  const [openPickSlot, setOpenPickSlot] = useState<string>();
  const [selectedPlayer, setSelectedPlayer] = useState<FplRecommendationCandidate>();
  const [selectionError, setSelectionError] = useState<string>();
  const squadBuilder = useMemo(() => new FplSquadBuilder(), []);
  const lineupProjector = useMemo(() => new FplLineupProjector(), []);
  const captainRecommender = useMemo(() => new FplCaptainRecommender(), []);
  const pickHighlighter = useMemo(() => new FplPickHighlighter(), []);

  useEffect(() => {
    setHasLoaded(true);
  }, []);

  useEffect(() => {
    if (!hasLoaded) {
      return;
    }

    try {
      window.localStorage.setItem(storageKey, JSON.stringify(draft));
    } catch {
      setStorageError('Your team is available for this session, but could not be saved in this browser.');
    }
  }, [draft, hasLoaded]);

  const recommendationById = useMemo(
    () => new Map(data.recommendations.map((recommendation) => [
      recommendation.candidate.player.id,
      recommendation,
    ])),
    [data.recommendations],
  );
  const playerPool = data.gameweek.candidates;
  const pickHighlights = useMemo(
    () => pickHighlighter.highlight(playerPool, data.recommendations),
    [data.recommendations, pickHighlighter, playerPool],
  );
  const playersById = useMemo(
    () => new Map(playerPool.map((candidate) => [candidate.player.id, candidate])),
    [playerPool],
  );
  useEffect(() => {
    const validPlayerIds: string[] = [];
    for (const playerId of draft.playerIds) {
      const candidate = playersById.get(playerId);
      if (!candidate) {
        continue;
      }

      const result = squadBuilder.addPlayer(validPlayerIds, candidate, playerPool);
      if (result.success) {
        validPlayerIds.push(playerId);
      }
    }

    if (
      validPlayerIds.length !== draft.playerIds.length
      || validPlayerIds.some((playerId, index) => playerId !== draft.playerIds[index])
    ) {
      setDraft((currentDraft) => ({ ...currentDraft, playerIds: validPlayerIds }));
      setSelectionError('Your saved squad was adjusted to match the available players and squad rules.');
    }
  }, [draft.playerIds, playerPool, playersById, squadBuilder]);
  const selectedCandidates = draft.playerIds
    .map((id) => playersById.get(id))
    .filter((candidate): candidate is FplRecommendationCandidate => candidate !== undefined);
  const selectedCostTenths = selectedCandidates.reduce(
    (total, candidate) => total + Math.round(candidate.price * 10),
    0,
  );
  const selectedCost = selectedCostTenths / 10;
  const configuredBudget = parseBudgetLimit(draft.budgetLimit);
  const remainingBudget = configuredBudget === undefined ? undefined : configuredBudget - selectedCost;
  const projectedLineup = useMemo(
    () => lineupProjector.project(selectedCandidates, data.recommendations),
    [data.recommendations, lineupProjector, selectedCandidates],
  );
  const captainRecommendation = useMemo(
    () => captainRecommender.recommend(projectedLineup, data.recommendations),
    [captainRecommender, data.recommendations, projectedLineup],
  );

  const filteredCandidates = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return [...playerPool]
      .filter((candidate) => (
        (positionFilter === 'All' || candidate.player.position === positionFilter)
        && (!normalizedSearch
          || candidate.player.fullName.toLowerCase().includes(normalizedSearch)
          || candidate.teamShortName.toLowerCase().includes(normalizedSearch))
      ))
      .sort((left, right) => {
        const leftProjection = recommendationById.get(left.player.id)?.projectedPoints ?? -1;
        const rightProjection = recommendationById.get(right.player.id)?.projectedPoints ?? -1;
        return rightProjection - leftProjection
          || (right.player.performance.pointsPerGame ?? 0) - (left.player.performance.pointsPerGame ?? 0)
          || left.player.fullName.localeCompare(right.player.fullName);
      });
  }, [playerPool, positionFilter, recommendationById, search]);
  const visibleCandidates = filteredCandidates.slice(0, visibleCount);
  const recommendedCandidatesByPosition = useMemo(() => {
    const recommendations = new Map<FplPosition, readonly FplRecommendationCandidate[]>();
    for (const { value: position } of positions) {
      const candidates = playerPool
        .filter((candidate) => (
          candidate.player.position === position
          && !draft.playerIds.includes(candidate.player.id)
        ))
        .filter((candidate) => (
          !draft.budgetEnabled || configuredBudget !== undefined
        ))
        .filter((candidate) => squadBuilder.addPlayer(
          draft.playerIds,
          candidate,
          playerPool,
          draft.budgetEnabled ? configuredBudget : undefined,
        ).success)
        .sort((left, right) => (
          (recommendationById.get(right.player.id)?.projectedPoints ?? -1)
          - (recommendationById.get(left.player.id)?.projectedPoints ?? -1)
        ))
        .slice(0, 3);
      recommendations.set(position, candidates);
    }
    return recommendations;
  }, [configuredBudget, draft.budgetEnabled, draft.playerIds, playerPool, recommendationById, squadBuilder]);

  function selectCandidate(candidate: FplRecommendationCandidate) {
    if (draft.budgetEnabled && configuredBudget === undefined) {
      setSelectionError('Enter a valid budget in millions before adding players.');
      return;
    }

    const result = squadBuilder.addPlayer(
      draft.playerIds,
      candidate,
      playerPool,
      draft.budgetEnabled ? configuredBudget : undefined,
    );
    if (!result.success) {
      setSelectionError(result.message);
      return;
    }

    setDraft((currentDraft) => ({
      ...currentDraft,
      playerIds: [...result.playerIds],
    }));
    setOpenPickSlot(undefined);
    setSelectionError(undefined);
  }

  function removeCandidate(playerId: string) {
    setDraft((currentDraft) => ({
      ...currentDraft,
      playerIds: [...squadBuilder.removePlayer(currentDraft.playerIds, playerId)],
    }));
    setSelectionError(undefined);
  }

  function changePositionFilter(filter: PositionFilter) {
    setPositionFilter(filter);
    setVisibleCount(visiblePlayerLimit);
  }

  function changeSearch(value: string) {
    setSearch(value);
    setVisibleCount(visiblePlayerLimit);
  }

  return (
    <>
      <section className="manager-squad" aria-label="Your FPL squad">
        <div className="manager-squad-heading">
          <div>
            <p className="eyebrow">YOUR DRAFT</p>
            <h2>My FPL team</h2>
          </div>
          <div className="squad-total">
            <strong>{selectedCandidates.length}/15</strong>
            <span>players selected</span>
          </div>
        </div>

        <div className="squad-controls">
          <label className="team-name-field">
            Team name
            <input
              maxLength={32}
              value={draft.teamName}
              onChange={(event) => {
                const teamName = event.currentTarget.value;
                setDraft((currentDraft) => ({ ...currentDraft, teamName }));
              }}
            />
          </label>
          <label className="budget-toggle">
            <input
              type="checkbox"
              checked={draft.budgetEnabled}
              onChange={(event) => {
                const budgetEnabled = event.currentTarget.checked;
                setDraft((currentDraft) => ({ ...currentDraft, budgetEnabled }));
                setSelectionError(undefined);
              }}
            />
            <span className="budget-toggle-track" aria-hidden="true"><span /></span>
            <span>Enforce budget</span>
          </label>
          <label className="budget-limit-field">
            Budget limit (£m)
            <input
              type="text"
              inputMode="decimal"
              maxLength={8}
              value={draft.budgetLimit}
              aria-invalid={draft.budgetEnabled && configuredBudget === undefined}
              onChange={(event) => {
                const budgetLimit = event.currentTarget.value;
                setDraft((currentDraft) => ({ ...currentDraft, budgetLimit }));
                setSelectionError(undefined);
              }}
            />
          </label>
          <div className={`budget-meter${draft.budgetEnabled ? ' is-active' : ''}`}>
            <span>{draft.budgetEnabled ? (remainingBudget !== undefined && remainingBudget < 0 ? 'Over budget' : 'Budget left') : 'Squad value'}</span>
            <strong>
              {draft.budgetEnabled && remainingBudget === undefined
                ? 'Enter a valid limit'
                : draft.budgetEnabled && remainingBudget !== undefined && remainingBudget < 0
                  ? `£${Math.abs(remainingBudget).toFixed(1)}m over`
                  : draft.budgetEnabled
                    ? `£${remainingBudget?.toFixed(1)}m`
                    : `£${selectedCost.toFixed(1)}m`}
            </strong>
          </div>
          <button
            type="button"
            className="button button-secondary clear-squad-button"
            disabled={draft.playerIds.length === 0}
            onClick={() => {
              setDraft((currentDraft) => ({ ...currentDraft, playerIds: [] }));
              setSelectionError(undefined);
            }}
          >
            Clear all
          </button>
        </div>

        <div className="position-counts">
          {positions.map((position) => {
            const count = selectedCandidates.filter(
              (candidate) => candidate.player.position === position.value,
            ).length;
            return (
              <span className="position-count" key={position.value}>
                <strong>{position.shortLabel}</strong> {count}/{position.limit}
              </span>
            );
          })}
          <span className="position-count">
            <strong>Club cap</strong> 3 max
          </span>
        </div>

        <FormationPitch
          lineup={projectedLineup}
          captainPlayerId={captainRecommendation?.candidate.player.id}
          modelPickRanks={pickHighlights.modelRanks}
          officialPickRanks={pickHighlights.officialRanks}
          recommendationById={recommendationById}
          recommendedCandidatesByPosition={recommendedCandidatesByPosition}
          openPickSlot={openPickSlot}
          onTogglePickMenu={(slotKey) => setOpenPickSlot(slotKey)}
          onSelectCandidate={selectCandidate}
          onRemove={removeCandidate}
        />
        {selectedCandidates.length === FPL_SQUAD_SIZE && projectedLineup.isComplete && captainRecommendation && (
          <section className="captain-recommendation" aria-label="Recommended captain">
            <span className="captain-mark" aria-hidden="true">C</span>
            <div>
              <p className="eyebrow">xBTLp CAPTAIN PICK</p>
              <h3>{captainRecommendation.candidate.player.fullName}</h3>
              <p className="captain-projection">
                {captainRecommendation.projectedPoints.toFixed(1)} projected points
                {captainRecommendation.candidate.officialExpectedPoints !== undefined
                  ? ` · FPL xPts ${captainRecommendation.candidate.officialExpectedPoints.toFixed(1)}`
                  : ''}
              </p>
              <p className="captain-reasons">{captainRecommendation.reasons.join(' · ')}</p>
            </div>
          </section>
        )}
        {selectionError && <p className="selection-error" role="alert">{selectionError}</p>}
        {storageError && <p className="storage-message" role="status">{storageError}</p>}
      </section>

      <section className="picker-section" aria-label="Choose players for your team">
        <div className="picker-heading">
          <div>
            <p className="eyebrow">PLAYER MARKET</p>
            <h2>Choose your players</h2>
            <p className="picker-subtitle">
              Top three picks per position from xBTLp and FPL xPts are highlighted. Select up to 15 players; set a budget limit if you want one.
            </p>
            <div className="pick-legend" aria-label="Pick highlight legend">
              <span className="legend-model">xBTLp</span>
              <span className="legend-fpl">FPL xPts</span>
              <span className="legend-overlap">Both</span>
            </div>
          </div>
          <span className="result-count">
            Showing {visibleCandidates.length} of {filteredCandidates.length}
          </span>
        </div>

        <div className="picker-toolbar">
          <label className="search-field">
            <span aria-hidden="true" className="search-icon">⌕</span>
            <input
              type="search"
              aria-label="Search FPL players"
              placeholder="Search a player or club"
              value={search}
              onChange={(event) => changeSearch(event.currentTarget.value)}
            />
          </label>
          <div className="position-filters" aria-label="Filter by position">
            {positionFilters.map((filter) => (
              <button
                type="button"
                key={filter}
                aria-pressed={positionFilter === filter}
                className={`filter-chip${positionFilter === filter ? ' is-selected' : ''}`}
                onClick={() => changePositionFilter(filter)}
              >
                {positionFilterLabels[filter]}
              </button>
            ))}
          </div>
        </div>

        <div className="picker-list">
          {visibleCandidates.map((candidate) => {
            const { player } = candidate;
            const recommendation = recommendationById.get(player.id);
            const topPickRank = pickHighlights.modelRanks.get(player.id);
            const fplPickRank = pickHighlights.officialRanks.get(player.id);
            const isOverlapPick = topPickRank !== undefined && fplPickRank !== undefined;
            const isSelected = draft.playerIds.includes(player.id);
            const pickClasses = [
              topPickRank !== undefined && 'is-model-pick',
              fplPickRank !== undefined && 'is-fpl-pick',
              isOverlapPick && 'is-overlap-pick',
            ].filter(Boolean).join(' ');
            return (
              <article className={`picker-player ${pickClasses}`} key={player.id}>
                <button
                  type="button"
                  className="picker-player-identity"
                  aria-label={`View detailed stats and form for ${player.fullName}`}
                  onClick={() => setSelectedPlayer(candidate)}
                >
                  <ClubShirtIcon
                    className="picker-shirt-icon"
                    teamShortName={candidate.teamShortName}
                    teamName={player.team}
                  />
                  <span className="picker-player-info">
                    <span className="picker-player-name">
                      <strong>{player.fullName}</strong>
                      {(topPickRank !== undefined || fplPickRank !== undefined) && (
                        <span className={`model-pick-badge${isOverlapPick ? ' is-overlap-badge' : fplPickRank !== undefined ? ' is-fpl-badge' : ''}`}>
                          {isOverlapPick
                            ? 'xBTLp + FPL xPts'
                            : topPickRank !== undefined
                              ? topPickRank === 1 ? `Top ${player.position} pick` : 'xBTLp pick'
                              : `FPL xPts #${fplPickRank}`}
                        </span>
                      )}
                    </span>
                    <span>{player.position} · {candidate.teamShortName}</span>
                    <span className="player-availability">{availabilityLabel(candidate)}</span>
                  </span>
                </button>

                <div className="picker-player-metrics">
                  <span><small>xBTLp</small><strong>{recommendation ? `${recommendation.projectedPoints.toFixed(1)} pts` : '—'}</strong></span>
                  <span><small>FPL xPts</small><strong>{candidate.officialExpectedPoints !== undefined ? `${candidate.officialExpectedPoints.toFixed(1)} pts` : '—'}</strong></span>
                  <span>
                    <small>xBTLp gap</small>
                    <strong>{formatModelGap(recommendation?.projectedPoints, candidate.officialExpectedPoints)}</strong>
                  </span>
                  <span><small>Price · fixture</small><strong>£{candidate.price.toFixed(1)}m · {formatFixtures(candidate)}</strong></span>
                </div>

                <button
                  type="button"
                  className={`button ${isSelected ? 'button-remove' : 'button-add'}`}
                  aria-pressed={isSelected}
                  onClick={() => (
                    isSelected
                      ? removeCandidate(player.id)
                      : selectCandidate(candidate)
                  )}
                >
                  {isSelected ? 'In your team' : 'Add to team'}
                </button>
              </article>
            );
          })}
          {visibleCandidates.length === 0 && (
            <div className="state-panel">No players match this search and position.</div>
          )}
        </div>

        {visibleCandidates.length < filteredCandidates.length && (
          <div className="load-more-row">
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setVisibleCount((count) => count + visiblePlayerLimit)}
            >
              Show more players
            </button>
          </div>
        )}
      </section>
      <p className="data-source-note">
        FPL public data · Independent fan tool, not affiliated with or endorsed by the Premier
        League or Fantasy Premier League. Shirt icons are original illustrations using club colors,
        not official badges or exact kit artwork.
      </p>
      <PlayerDetailsDialog
        candidate={selectedPlayer}
        recommendation={selectedPlayer ? recommendationById.get(selectedPlayer.player.id) : undefined}
        onClose={() => setSelectedPlayer(undefined)}
      />
    </>
  );
}

function loadDraft(): DraftLoadResult {
  const emptyDraft: ManagerDraft = {
    teamName: 'My Team',
    playerIds: [],
    budgetEnabled: false,
    budgetLimit: defaultBudgetLimit,
  };
  try {
    const serialized = window.localStorage.getItem(storageKey);
    if (!serialized) {
      return { draft: emptyDraft };
    }

    const saved: unknown = JSON.parse(serialized);
    if (
      typeof saved !== 'object'
      || saved === null
      || !('teamName' in saved)
      || typeof saved.teamName !== 'string'
      || !('playerIds' in saved)
      || !Array.isArray(saved.playerIds)
      || !saved.playerIds.every((id) => typeof id === 'string')
    ) {
      throw new Error('Saved team data has an unexpected format.');
    }
    return {
      draft: {
        teamName: saved.teamName,
        playerIds: saved.playerIds,
        budgetEnabled: 'budgetEnabled' in saved && typeof saved.budgetEnabled === 'boolean'
          ? saved.budgetEnabled
          : false,
        budgetLimit: 'budgetLimit' in saved
          && typeof saved.budgetLimit === 'string'
          && parseBudgetLimit(saved.budgetLimit) !== undefined
          ? saved.budgetLimit
          : defaultBudgetLimit,
      },
    };
  } catch {
    return {
      draft: emptyDraft,
      error: 'Your saved team could not be read; a fresh team draft has been opened.',
    };
  }
}

function parseBudgetLimit(value: string): number | undefined {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d+(?:\.\d{0,1})?$/.test(normalized)) {
    return undefined;
  }

  const budget = Number(normalized);
  return Number.isFinite(budget) && budget <= 10000 ? budget : undefined;
}

interface FormationPitchProps {
  lineup: ProjectedFplLineup;
  captainPlayerId?: string;
  modelPickRanks: ReadonlyMap<string, number>;
  officialPickRanks: ReadonlyMap<string, number>;
  recommendationById: ReadonlyMap<string, { projectedPoints: number }>;
  recommendedCandidatesByPosition: ReadonlyMap<FplPosition, readonly FplRecommendationCandidate[]>;
  openPickSlot?: string;
  onTogglePickMenu: (slotKey?: string) => void;
  onSelectCandidate: (candidate: FplRecommendationCandidate) => void;
  onRemove: (playerId: string) => void;
}

function FormationPitch({
  lineup,
  captainPlayerId,
  modelPickRanks,
  officialPickRanks,
  recommendationById,
  recommendedCandidatesByPosition,
  openPickSlot,
  onTogglePickMenu,
  onSelectCandidate,
  onRemove,
}: FormationPitchProps) {
  const menuIdPrefix = useId();
  const rows: Array<{
    label: string;
    position: FplPosition;
    players: readonly FplRecommendationCandidate[];
    slots: number;
  }> = [
    { label: 'Forwards', position: 'Forward', players: lineup.forwards, slots: lineup.forwardSlots },
    { label: 'Midfielders', position: 'Midfielder', players: lineup.midfielders, slots: lineup.midfielderSlots },
    { label: 'Defenders', position: 'Defender', players: lineup.defenders, slots: lineup.defenderSlots },
    { label: 'Goalkeeper', position: 'Goalkeeper', players: lineup.goalkeepers, slots: lineup.goalkeeperSlots },
  ];

  useEffect(() => {
    if (!openPickSlot) {
      return;
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onTogglePickMenu(undefined);
      }
    }

    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [onTogglePickMenu, openPickSlot]);

  return (
    <div className="formation-layout">
      <div className="formation-pitch">
        <div className="pitch-mark pitch-center-circle" aria-hidden="true" />
        <div className="pitch-mark pitch-halfway-line" aria-hidden="true" />
        <div className="formation-status">
          <strong>{lineup.isComplete ? `AUTO XI · ${lineup.formation}` : `DEFAULT SHAPE · ${lineup.formation}`}</strong>
          <span>
            {lineup.isComplete
              ? 'Top projected players start; remaining picks are on the bench.'
              : 'Fill the 4-4-2 slots; extra selected players stay on the bench.'}
          </span>
        </div>
        {rows.map((row) => (
          <div
            className={`formation-row formation-${row.label.toLowerCase()}${openPickSlot?.startsWith(`${row.position}-`) ? ' has-open-menu' : ''}`}
            key={row.label}
          >
            {row.players.map((candidate) => (
              <div
                className={`formation-player${modelPickRanks.has(candidate.player.id) ? ' is-model-pick' : ''}${officialPickRanks.has(candidate.player.id) ? ' is-fpl-pick' : ''}${modelPickRanks.has(candidate.player.id) && officialPickRanks.has(candidate.player.id) ? ' is-overlap-pick' : ''}`}
                key={candidate.player.id}
              >
                {candidate.player.id === captainPlayerId && (
                  <span className="formation-captain-marker" aria-label="Recommended captain">C</span>
                )}
                <ClubShirtIcon
                  className="formation-shirt-icon"
                  teamShortName={candidate.teamShortName}
                  teamName={candidate.player.team}
                />
                <span className="formation-player-name">{candidate.player.fullName}</span>
                <small>£{candidate.price.toFixed(1)}m</small>
                <button
                  type="button"
                  className="formation-remove-button"
                  aria-label={`Remove ${candidate.player.fullName}`}
                  onClick={() => onRemove(candidate.player.id)}
                >
                  ×
                </button>
              </div>
            ))}
            {Array.from({ length: Math.max(0, row.slots - row.players.length) }, (_, index) => {
              const slotKey = `${row.position}-${index}`;
              const isMenuOpen = openPickSlot === slotKey;
              const menuId = `${menuIdPrefix}-recommended-${row.position}-${index}`;
              const recommendedCandidates = recommendedCandidatesByPosition.get(row.position) ?? [];
              return (
                <div
                  className={`formation-player formation-empty-slot${isMenuOpen ? ' is-menu-open' : ''}`}
                  key={`empty-${row.label}-${index}`}
                  onBlur={(event) => {
                    const nextTarget = event.relatedTarget;
                    if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
                      onTogglePickMenu(undefined);
                    }
                  }}
                >
                  <button
                    type="button"
                    className="empty-slot-shirt"
                    aria-label={`Choose a ${row.position.toLowerCase()} pick`}
                    aria-haspopup="dialog"
                    aria-expanded={isMenuOpen}
                    aria-controls={isMenuOpen ? menuId : undefined}
                    onClick={() => onTogglePickMenu(isMenuOpen ? undefined : slotKey)}
                  >
                    +
                  </button>
                  <span className="empty-slot-label">Pick player</span>
                  {isMenuOpen && (
                    <div
                      className="formation-pick-menu"
                      id={menuId}
                      role="dialog"
                      aria-label={`Recommended ${row.position.toLowerCase()} picks`}
                    >
                      <div className="formation-pick-menu-heading">
                        <strong>xBTLp {row.position.toLowerCase()} picks</strong>
                        <button
                          type="button"
                          aria-label="Close recommended picks"
                          onClick={() => onTogglePickMenu(undefined)}
                        >
                          ×
                        </button>
                      </div>
                      {recommendedCandidates.length > 0 ? (
                        <ul>
                          {recommendedCandidates.map((candidate) => (
                            <li key={candidate.player.id}>
                              <button
                                type="button"
                                className="formation-pick-option"
                                onClick={() => onSelectCandidate(candidate)}
                              >
                                <ClubShirtIcon
                                  className="formation-pick-shirt"
                                  teamShortName={candidate.teamShortName}
                                  teamName={candidate.player.team}
                                />
                                <span className="formation-pick-player">
                                  <strong>{candidate.player.fullName}</strong>
                                  <small>{candidate.teamShortName} · £{candidate.price.toFixed(1)}m</small>
                                </span>
                                <span className="formation-pick-points">
                                  <strong>{recommendationById.get(candidate.player.id)?.projectedPoints.toFixed(1) ?? '—'}</strong>
                                  <small>xBTLp</small>
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="formation-pick-empty">
                          No eligible xBTLp picks. Check your squad limits or budget.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
        {lineup.goalkeepers.length
          + lineup.defenders.length
          + lineup.midfielders.length
          + lineup.forwards.length === 0 && (
            <p className="formation-empty">Choose players below to build your team.</p>
          )}
      </div>
      <section className="formation-bench" aria-label="Bench">
        <h3>Bench <span>{lineup.bench.length}</span></h3>
        {lineup.bench.length === 0 ? (
          <p>No extra picks on the bench yet.</p>
        ) : (
          <ul>
            {lineup.bench.map((candidate) => (
              <li key={candidate.player.id}>
                <ClubShirtIcon
                  className="bench-shirt-icon"
                  teamShortName={candidate.teamShortName}
                  teamName={candidate.player.team}
                />
                <span>{candidate.player.fullName}<small>{candidate.player.position} · {candidate.teamShortName}</small></span>
                <button
                  type="button"
                  className="formation-remove-button"
                  aria-label={`Remove ${candidate.player.fullName}`}
                  onClick={() => onRemove(candidate.player.id)}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function availabilityLabel(candidate: FplRecommendationCandidate): string {
  if (candidate.status !== 'a') {
    const labels: Record<string, string> = {
      d: 'Doubtful',
      i: 'Injured',
      n: 'Not in squad',
      s: 'Suspended',
      u: 'Unavailable',
    };
    return labels[candidate.status] ?? 'Availability unknown';
  }
  if (candidate.chanceOfPlaying !== undefined && candidate.chanceOfPlaying < 100) {
    return `${candidate.chanceOfPlaying}% chance of playing`;
  }
  return 'Available';
}

function formatFixtures(candidate: FplRecommendationCandidate): string {
  if (candidate.fixtures.length === 0) {
    return 'Blank';
  }

  return candidate.fixtures
    .map((fixture) => `${fixture.opponent} ${fixture.isHome ? '(H)' : '(A)'} · FDR ${fixture.difficulty}`)
    .join(' · ');
}

function formatModelGap(
  modelProjection: number | undefined,
  officialProjection: number | undefined,
): string {
  if (modelProjection === undefined || officialProjection === undefined) {
    return '—';
  }

  const difference = modelProjection - officialProjection;
  return `${difference > 0 ? '+' : ''}${difference.toFixed(1)} pts`;
}
