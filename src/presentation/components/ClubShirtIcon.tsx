import { useId } from 'react';

interface Props {
  teamShortName: string;
  teamName: string;
  className?: string;
}

type KitPattern = 'stripes' | 'halves' | 'hoops' | 'sleeves' | 'solid';

interface KitColors {
  primary: string;
  secondary: string;
  pattern: KitPattern;
}

const kits: Record<string, KitColors> = {
  ARS: { primary: '#d71920', secondary: '#ffffff', pattern: 'sleeves' },
  AVL: { primary: '#670e36', secondary: '#95bfe5', pattern: 'sleeves' },
  BHA: { primary: '#0057b8', secondary: '#ffffff', pattern: 'stripes' },
  BOU: { primary: '#c8102e', secondary: '#171717', pattern: 'stripes' },
  BRE: { primary: '#d71920', secondary: '#ffffff', pattern: 'hoops' },
  BUR: { primary: '#6c1d45', secondary: '#8ac6e8', pattern: 'sleeves' },
  CHE: { primary: '#034694', secondary: '#ffffff', pattern: 'solid' },
  CRY: { primary: '#1b458f', secondary: '#c41230', pattern: 'halves' },
  EVE: { primary: '#003399', secondary: '#ffffff', pattern: 'solid' },
  FUL: { primary: '#ffffff', secondary: '#171717', pattern: 'sleeves' },
  LEE: { primary: '#ffffff', secondary: '#f5cd2f', pattern: 'sleeves' },
  LIV: { primary: '#c8102e', secondary: '#ffffff', pattern: 'solid' },
  MCI: { primary: '#6caddf', secondary: '#ffffff', pattern: 'solid' },
  MUN: { primary: '#da291c', secondary: '#171717', pattern: 'sleeves' },
  NEW: { primary: '#ffffff', secondary: '#171717', pattern: 'stripes' },
  NFO: { primary: '#dd0000', secondary: '#ffffff', pattern: 'sleeves' },
  SUN: { primary: '#e31b23', secondary: '#ffffff', pattern: 'stripes' },
  TOT: { primary: '#ffffff', secondary: '#132257', pattern: 'sleeves' },
  WHU: { primary: '#7a263a', secondary: '#8ac6e8', pattern: 'sleeves' },
  WOL: { primary: '#fdb913', secondary: '#171717', pattern: 'sleeves' },
};

const shirtShape = 'M22 8 30 4l6 6 6-6 8 4 12 7-5 11-7-4v32H22V22l-7 4-5-11 12-7Z';

export function ClubShirtIcon({ teamShortName, teamName, className = '' }: Props) {
  const clipId = `shirt-${useId().replace(/:/g, '')}`;
  const kit = kits[teamShortName] ?? { primary: '#5d4b68', secondary: '#f0e9f2', pattern: 'solid' };

  return (
    <span className={`club-shirt ${className}`} title={`${teamName} shirt`} aria-hidden="true">
      <svg viewBox="0 0 72 60" focusable="false">
        <defs>
          <clipPath id={clipId}>
            <path d={shirtShape} />
          </clipPath>
        </defs>
        <path d={shirtShape} fill={kit.primary} />
        <g clipPath={`url(#${clipId})`}>
          {kit.pattern === 'stripes' && (
            <path d="M27 4h4v54h-4zm7 0h4v54h-4zm7 0h4v54h-4z" fill={kit.secondary} />
          )}
          {kit.pattern === 'halves' && (
            <path d="M36 4h36v54H36z" fill={kit.secondary} />
          )}
          {kit.pattern === 'hoops' && (
            <>
              <path d="M8 20h56v6H8zm0 14h56v6H8z" fill={kit.secondary} />
              <path d="M8 23h56v2H8zm0 14h56v2H8z" fill={kit.primary} />
            </>
          )}
          {kit.pattern === 'sleeves' && (
            <path d="m22 8 8-4 6 6-5 7-12-5zm28 0-8-4-6 6 5 7 12-5z" fill={kit.secondary} />
          )}
          {kit.pattern === 'solid' && (
            <path d="M22 28h28v6H22z" fill={kit.secondary} opacity="0.8" />
          )}
        </g>
        <path d={shirtShape} fill="none" stroke="rgba(25,18,28,.2)" strokeWidth="1.5" />
        <path d="M31 5.5c1.1 3.2 2.8 4.8 5 4.8s3.9-1.6 5-4.8" fill="none" stroke="rgba(25,18,28,.35)" strokeWidth="1.8" />
      </svg>
    </span>
  );
}
