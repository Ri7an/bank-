import React from 'react';
import { BOARD_TILES, GROUP_COLORS } from '../data/boardData';
import type { Player, PropertyState, TileData, TurnPhase } from '../types/game';
import { DiceView } from './DiceView';

interface BoardViewProps {
  players: Player[];
  currentPlayer: Player;
  properties: Record<number, PropertyState>;
  dice: [number, number];
  rolling: boolean;
  phase: TurnPhase;
  bailAmount: number;
  pendingDebt: { amount: number; reason: string } | null;
  onTileClick: (tile: TileData) => void;
  onRollDice: () => void;
  onEndTurn: () => void;
  onPayBail: () => void;
  onUseJailCard: () => void;
  onResolveDebt: () => void;
  onBankrupt: () => void;
}

/** 3D-styled miniature car token SVG with exhaust smoke effect */
const Token3D: React.FC<{ player: Player; isCurrent: boolean; isMoving: boolean }> = ({
  player,
  isCurrent,
  isMoving,
}) => {
  const showSmoke = isCurrent || isMoving;

  return (
    <div
      className={isCurrent ? 'token-active' : ''}
      style={{
        position: 'relative',
        width: 30,
        height: 26,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        filter: isCurrent
          ? 'drop-shadow(0 4px 5px rgba(0,0,0,0.5))'
          : 'drop-shadow(0 2px 3px rgba(0,0,0,0.35))',
      }}
    >
      {showSmoke && (
        <div
          style={{
            position: 'absolute',
            right: -6,
            bottom: 4,
            pointerEvents: 'none',
            zIndex: 0,
          }}
        >
          <span
            className="smoke-puff-a"
            style={{
              position: 'absolute',
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: 'rgba(255, 255, 255, 0.92)',
              boxShadow: '0 0 5px rgba(0,0,0,0.18)',
            }}
          />
          <span
            className="smoke-puff-b"
            style={{
              position: 'absolute',
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: 'rgba(226, 232, 240, 0.85)',
            }}
          />
        </div>
      )}

      <svg width="28" height="24" viewBox="0 0 36 30" style={{ position: 'relative', zIndex: 2 }}>
        <ellipse cx="18" cy="26" rx="13" ry="3" fill="rgba(0,0,0,0.3)" />
        <path
          d="M5 17 L8 10 Q10 7 15 7 L22 7 Q26 7 28 11 L32 14 Q34 15 34 18 L34 21 Q34 23 31 23 L6 23 Q3 23 3 20 Z"
          fill={player.color}
          stroke="#111827"
          strokeWidth="1.6"
        />
        <path
          d="M10 11 Q12 8.5 16 8.5 L21 8.5 Q24 8.5 26 11 L26 14 L9 14 Z"
          fill="rgba(255,255,255,0.35)"
        />
        <path
          d="M11 11.5 L15 9.5 L22 9.5 L25 11.5 L25 14 L10 14 Z"
          fill="#e0f2fe"
          stroke="#111827"
          strokeWidth="0.9"
        />
        <circle cx="32.5" cy="17.5" r="1.8" fill="#fef08a" />
        <circle cx="10.5" cy="23" r="3.8" fill="#1e293b" />
        <circle cx="10.5" cy="23" r="1.5" fill="#cbd5e1" />
        <circle cx="26.5" cy="23" r="3.8" fill="#1e293b" />
        <circle cx="26.5" cy="23" r="1.5" fill="#cbd5e1" />
      </svg>
    </div>
  );
};

const HouseIcon: React.FC<{ isHotel?: boolean }> = ({ isHotel }) => (
  <span
    style={{
      display: 'inline-block',
      width: isHotel ? 12 : 8,
      height: isHotel ? 9 : 8,
      background: isHotel
        ? 'linear-gradient(145deg, #ef4444 0%, #991b1b 100%)'
        : 'linear-gradient(145deg, #4ade80 0%, #15803d 100%)',
      border: '1px solid #fff',
      borderRadius: isHotel ? '3px 3px 1.5px 1.5px' : '2px 2px 1px 1px',
      boxShadow: '0 2px 0 rgba(0,0,0,0.45)',
    }}
  />
);

/** Crisp illustrated SVG artwork for special tiles & corners */
const SpecialTileArtwork: React.FC<{ type: TileData['type'] }> = ({ type }) => {
  switch (type) {
    case 'start':
      return (
        <svg width="36" height="22" viewBox="0 0 40 24">
          <polygon points="20,1 39,13 28,13 28,23 12,23 12,13 1,13" fill="#dc2626" stroke="#1e1e1e" strokeWidth="1.5" />
        </svg>
      );
    case 'luck':
      return (
        <svg width="28" height="24" viewBox="0 0 32 26">
          <rect x="2" y="4" width="13" height="13" rx="3" fill="#fff" stroke="#1e1e1e" strokeWidth="1.5" transform="rotate(-10 8 10)" />
          <circle cx="8" cy="10" r="1.6" fill="#dc2626" />
          <rect x="15" y="8" width="13" height="13" rx="3" fill="#fff" stroke="#1e1e1e" strokeWidth="1.5" transform="rotate(8 21 14)" />
          <circle cx="19" cy="12" r="1.4" fill="#1e1e1e" />
          <circle cx="24" cy="17" r="1.4" fill="#1e1e1e" />
        </svg>
      );
    case 'court':
      return (
        <svg width="26" height="24" viewBox="0 0 28 26">
          <line x1="14" y1="3" x2="14" y2="23" stroke="#78350f" strokeWidth="2" />
          <line x1="5" y1="7" x2="23" y2="7" stroke="#78350f" strokeWidth="2" />
          <path d="M5 7 L2 15 L8 15 Z" fill="#facc15" stroke="#78350f" strokeWidth="1.2" />
          <path d="M23 7 L20 15 L26 15 Z" fill="#facc15" stroke="#78350f" strokeWidth="1.2" />
          <rect x="8" y="22" width="12" height="3" rx="1" fill="#78350f" />
        </svg>
      );
    case 'tax':
      return (
        <svg width="26" height="24" viewBox="0 0 28 26">
          <rect x="4" y="5" width="20" height="16" rx="3" fill="#fef3c7" stroke="#78350f" strokeWidth="1.6" />
          <circle cx="14" cy="13" r="4.5" fill="#f59e0b" stroke="#78350f" strokeWidth="1.2" />
          <text x="14" y="16" textAnchor="middle" fill="#78350f" fontSize="8" fontWeight="900">$</text>
        </svg>
      );
    case 'station':
      return (
        <svg width="24" height="24" viewBox="0 0 28 28">
          <rect x="6" y="5" width="13" height="19" rx="2" fill="#dc2626" stroke="#1e1e1e" strokeWidth="1.5" />
          <rect x="8" y="8" width="9" height="5" fill="#fef08a" stroke="#1e1e1e" strokeWidth="1" />
          <path d="M19 10 L23 10 L23 20 Q23 22 21 22" fill="none" stroke="#1e1e1e" strokeWidth="2" />
        </svg>
      );
    case 'prison':
      return (
        <svg width="32" height="24" viewBox="0 0 34 26">
          <rect x="3" y="2" width="28" height="22" rx="2" fill="#e2e8f0" stroke="#1e1e1e" strokeWidth="1.6" />
          <line x1="10" y1="2" x2="10" y2="24" stroke="#334155" strokeWidth="2" />
          <line x1="17" y1="2" x2="17" y2="24" stroke="#334155" strokeWidth="2" />
          <line x1="24" y1="2" x2="24" y2="24" stroke="#334155" strokeWidth="2" />
          <circle cx="17" cy="13" r="4" fill="#f59e0b" stroke="#1e1e1e" strokeWidth="1.2" />
        </svg>
      );
    case 'rest':
      return (
        <svg width="32" height="24" viewBox="0 0 34 26">
          <ellipse cx="17" cy="21" rx="13" ry="3.5" fill="#38bdf8" />
          <circle cx="11" cy="12" r="6" fill="#16a34a" stroke="#14532d" strokeWidth="1.2" />
          <circle cx="22" cy="11" r="7" fill="#22c55e" stroke="#14532d" strokeWidth="1.2" />
          <rect x="21" y="16" width="2.5" height="5" fill="#78350f" />
        </svg>
      );
    case 'express_bus':
      return (
        <svg width="34" height="22" viewBox="0 0 38 24">
          <rect x="3" y="4" width="32" height="14" rx="4" fill="#dc2626" stroke="#1e1e1e" strokeWidth="1.5" />
          <rect x="6" y="7" width="7" height="5" rx="1" fill="#bae6fd" />
          <rect x="15" y="7" width="7" height="5" rx="1" fill="#bae6fd" />
          <rect x="24" y="7" width="8" height="5" rx="1" fill="#bae6fd" />
          <circle cx="10" cy="19" r="3" fill="#1e293b" />
          <circle cx="28" cy="19" r="3" fill="#1e293b" />
        </svg>
      );
    default:
      return null;
  }
};

const TileCell: React.FC<{
  tile: TileData;
  prop?: PropertyState;
  owner?: Player;
  playersHere: Player[];
  currentPlayerId: string;
  isMoving: boolean;
  onClick: () => void;
}> = ({ tile, prop, owner, playersHere, currentPlayerId, isMoving, onClick }) => {
  const groupInfo = tile.group ? GROUP_COLORS[tile.group] : null;
  const isCorner = tile.side === 'corner';
  const isProperty = tile.type === 'property';

  const houses = prop?.houses ?? 0;
  const houseContent =
    houses > 0 ? (
      <div style={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
        {houses === 5 ? (
          <HouseIcon isHotel />
        ) : (
          Array.from({ length: houses }).map((_, idx) => <HouseIcon key={idx} />)
        )}
      </div>
    ) : null;

  // Inner-facing color bar + full-length owner ribbon directly underneath it!
  const renderColorAndOwnerBars = () => {
    if (!isProperty || !groupInfo) return null;

    const ownerRibbon = owner ? (
      <div
        style={{
          background: owner.color,
          color: '#ffffff',
          fontSize: 9.5,
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          lineHeight: 1.15,
          overflow: 'hidden',
          whiteSpace: 'nowrap',
          textOverflow: 'ellipsis',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35)',
        }}
      >
        {tile.side === 'left' || tile.side === 'right' ? owner.name.slice(0, 5) : owner.name}
      </div>
    ) : null;

    if (tile.side === 'bottom') {
      return (
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2 }}>
          <div style={{ height: 12, background: groupInfo.bg, borderBottom: '1px solid #1e1e1e' }} />
          {owner && <div style={{ width: '100%', height: 16, borderBottom: '1.5px solid #1e1e1e' }}>{ownerRibbon}</div>}
        </div>
      );
    }
    if (tile.side === 'top') {
      return (
        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 2, transform: 'rotate(180deg)' }}>
          <div style={{ height: 12, background: groupInfo.bg, borderBottom: '1px solid #1e1e1e' }} />
          {owner && <div style={{ width: '100%', height: 16, borderBottom: '1.5px solid #1e1e1e' }}>{ownerRibbon}</div>}
        </div>
      );
    }
    if (tile.side === 'left') {
      return (
        <div
          dir="ltr"
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            right: 0,
            display: 'flex',
            flexDirection: 'row',
            zIndex: 2,
          }}
        >
          {owner && (
            <div style={{ width: 15, background: owner.color, color: '#fff', fontSize: 9.5, fontWeight: 700, writingMode: 'vertical-rl', display: 'flex', alignItems: 'center', justifyContent: 'center', borderLeft: '1px solid #1e1e1e' }}>
              {owner.name}
            </div>
          )}
          <div style={{ width: 12, background: groupInfo.bg, borderLeft: '1px solid #1e1e1e' }} />
        </div>
      );
    }
    if (tile.side === 'right') {
      return (
        <div
          dir="ltr"
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            display: 'flex',
            flexDirection: 'row',
            zIndex: 2,
          }}
        >
          <div style={{ width: 12, background: groupInfo.bg, borderRight: '1px solid #1e1e1e' }} />
          {owner && (
            <div style={{ width: 15, background: owner.color, color: '#fff', fontSize: 9.5, fontWeight: 700, writingMode: 'vertical-rl', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRight: '1px solid #1e1e1e' }}>
              {owner.name}
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  let bg = 'linear-gradient(180deg, #fbfaf5 0%, #f0ede0 100%)';
  if (prop?.mortgaged) bg = 'linear-gradient(180deg, #dcd9cf 0%, #c8c4b8 100%)';
  else if (tile.type === 'luck') bg = 'linear-gradient(160deg, #56c449 0%, #3a9a2f 100%)';
  else if (tile.type === 'court') bg = 'linear-gradient(160deg, #ef7e8c 0%, #d45464 100%)';
  else if (tile.type === 'tax') bg = 'linear-gradient(160deg, #fb923c 0%, #ea580c 100%)';
  else if (tile.type === 'station') bg = 'linear-gradient(160deg, #fde84e 0%, #e7c81e 100%)';
  else if (tile.type === 'prison') bg = 'linear-gradient(160deg, #7cc0eb 0%, #5098c9 100%)';
  else if (tile.type === 'rest') bg = 'linear-gradient(160deg, #74c452 0%, #509a33 100%)';
  else if (tile.type === 'express_bus') bg = 'linear-gradient(160deg, #f8f6ed 0%, #e6e2d1 100%)';

  const padStyle =
    !isProperty
      ? '3px'
      : tile.side === 'bottom'
      ? `${owner ? 29 : 14}px 2px 3px`
      : tile.side === 'top'
      ? `3px 2px ${owner ? 29 : 14}px`
      : tile.side === 'left'
      ? `3px ${owner ? 29 : 14}px 3px 2px`
      : `3px 2px 3px ${owner ? 29 : 14}px`;

  // Outward rotation for tabletop pass-and-play around the tablet
  const contentRotation =
    tile.side === 'top' || tile.id === 7 || tile.id === 17
      ? 'rotate(180deg)'
      : tile.side === 'left'
      ? 'rotate(90deg)'
      : tile.side === 'right'
      ? 'rotate(-90deg)'
      : 'none';

  return (
    <button
      type="button"
      onClick={onClick}
      dir="rtl"
      style={{
        gridColumn: tile.col + 1,
        gridRow: tile.row + 1,
        position: 'relative',
        background: bg,
        border: '1px solid #262018',
        padding: padStyle,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        cursor: 'pointer',
        overflow: 'visible',
        boxShadow:
          playersHere.length > 0
            ? 'inset 0 2px 0 rgba(255,255,255,0.85), inset 0 -2px 0 rgba(0,0,0,0.12), inset 0 0 0 2px rgba(245, 158, 11, 0.55)'
            : 'inset 0 2px 0 rgba(255,255,255,0.85), inset 0 -2px 0 rgba(0,0,0,0.1)',
      }}
    >
      {renderColorAndOwnerBars()}

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 2,
          transform: contentRotation,
          width: tile.side === 'left' || tile.side === 'right' ? '72%' : '100%',
        }}
      >
        {!isProperty && <SpecialTileArtwork type={tile.type} />}

        {!isProperty && (
          <span
            style={{
              fontSize: isCorner ? 14.5 : 14,
              fontWeight: 700,
              color: tile.type === 'rest' ? '#fff' : '#111827',
              textShadow: tile.type === 'rest' ? '0 1px 2px rgba(0,0,0,0.5)' : 'none',
              lineHeight: 1.1,
              textAlign: 'center',
            }}
          >
            {tile.name}
          </span>
        )}

        {tile.type === 'station' && tile.price && (
          <span style={{ fontSize: 12.5, fontWeight: 700, color: '#111827' }}>
            {owner ? owner.name : `${tile.price} ج`}
          </span>
        )}

        {isProperty && (
          <>
            <span
              style={{
                fontSize: 16,
                fontWeight: 700,
                color: '#0f172a',
                WebkitTextStroke: '0.35px #0f172a',
                lineHeight: 1.08,
                textAlign: 'center',
                whiteSpace: 'nowrap',
              }}
            >
              {tile.name}
            </span>
            {tile.price && (
              <span
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: prop?.mortgaged ? '#b91c1c' : '#1e293b',
                  whiteSpace: 'nowrap',
                }}
              >
                {prop?.mortgaged ? 'مرهونة' : `المبلغ ${tile.price}`}
              </span>
            )}
            {houseContent && <div style={{ marginTop: 1 }}>{houseContent}</div>}
          </>
        )}
      </div>

      {/* 3D Player Tokens */}
      {playersHere.length > 0 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 1,
            pointerEvents: 'none',
            zIndex: 10,
          }}
        >
          {playersHere.map((p) => (
            <Token3D
              key={p.id}
              player={p}
              isCurrent={p.id === currentPlayerId}
              isMoving={isMoving && p.id === currentPlayerId}
            />
          ))}
        </div>
      )}
    </button>
  );
};

export const BoardView: React.FC<BoardViewProps> = ({
  players,
  currentPlayer,
  properties,
  dice,
  rolling,
  phase,
  bailAmount,
  pendingDebt,
  onTileClick,
  onRollDice,
  onEndTurn,
  onPayBail,
  onUseJailCard,
  onResolveDebt,
  onBankrupt,
}) => {
  const activePlayers = players.filter((p) => !p.bankrupt);

  return (
    <div
      dir="ltr"
      style={{
        width: '100%',
        height: '100%',
        display: 'grid',
        gridTemplateColumns: '1.25fr repeat(9, 1fr) 1.25fr',
        gridTemplateRows: '1.25fr repeat(6, 1fr) 1.25fr',
        background: '#2b2116',
        border: '5px solid #2b2116',
        borderRadius: 14,
        boxShadow: '0 8px 0 #18120c, 0 22px 48px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.15)',
        overflow: 'hidden',
      }}
    >
      {/* Center Ivory Area with Recessed 2.5D Pit Depth */}
      <div
        dir="rtl"
        style={{
          gridColumn: '2 / 11',
          gridRow: '2 / 8',
          background: 'radial-gradient(circle at 50% 42%, #fdfcf7 0%, #f1efe3 75%, #e6e3d3 100%)',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '12px 20px',
          boxShadow: 'inset 0 6px 18px rgba(0,0,0,0.13), inset 0 0 0 1px rgba(0,0,0,0.08)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 8,
            border: '1.5px solid #262626',
            borderRadius: 14,
            pointerEvents: 'none',
          }}
        />

        {/* Top-Right Blue Stacked Deck ("محاكمة") */}
        <div
          className={phase === 'awaiting_card' ? 'deck-pulse' : ''}
          style={{
            position: 'absolute',
            top: 16,
            right: 22,
            width: 120,
            height: 74,
            background: 'linear-gradient(145deg, #38a8e8 0%, #1d7fb8 100%)',
            border: '1.5px solid #1e1e1e',
            borderRadius: '14px 4px 14px 14px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#111827',
            zIndex: 2,
            boxShadow:
              '3px 3px 0 #e2e8f0, 4px 4px 0 #1e1e1e, 6px 6px 0 #cbd5e1, 7px 7px 0 #1e1e1e, 0 12px 20px rgba(0,0,0,0.22), inset 0 2px 0 rgba(255,255,255,0.45)',
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 900 }}>محاكمة</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <SpecialTileArtwork type="court" />
            <span style={{ fontSize: 16 }}>💵</span>
          </div>
        </div>

        {/* Bottom-Left Green Stacked Deck ("حظك") */}
        <div
          className={phase === 'awaiting_card' ? 'deck-pulse' : ''}
          style={{
            position: 'absolute',
            bottom: 18,
            left: 22,
            width: 120,
            height: 74,
            background: 'linear-gradient(145deg, #56c449 0%, #38962d 100%)',
            border: '1.5px solid #1e1e1e',
            borderRadius: '14px 14px 14px 4px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 5,
            color: '#111827',
            zIndex: 2,
            boxShadow:
              '3px 3px 0 #e2e8f0, 4px 4px 0 #1e1e1e, 6px 6px 0 #cbd5e1, 7px 7px 0 #1e1e1e, 0 12px 20px rgba(0,0,0,0.22), inset 0 2px 0 rgba(255,255,255,0.45)',
          }}
        >
          <SpecialTileArtwork type="luck" />
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1 }}>
            <span style={{ fontSize: 14, fontWeight: 900 }}>حظك</span>
            <span style={{ fontSize: 15 }}>💵</span>
          </div>
        </div>

        {/* Central Bank Building Image + Bold Red "بنك الحظ" */}
        <div
          style={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 10,
            zIndex: 1,
          }}
        >
          <img
            src="/bank-building.jpg"
            alt="بنك الحظ"
            style={{
              width: 250,
              height: 145,
              objectFit: 'contain',
              mixBlendMode: 'multiply',
              pointerEvents: 'none',
            }}
          />

          <div
            style={{
              position: 'absolute',
              top: '44%',
              fontSize: 52,
              fontWeight: 900,
              color: '#c81e1e',
              lineHeight: 1,
              letterSpacing: '-1px',
              whiteSpace: 'nowrap',
            }}
          >
            بنك الحظ
          </div>
        </div>

        {/* Compact Turn & Dice Strip below the Bank Building */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            background: '#ffffff',
            border: '1.5px solid #1e1e1e',
            borderRadius: 14,
            padding: '7px 16px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
            zIndex: 3,
          }}
        >
          <DiceView dice={dice} rolling={rolling} />

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <span
                  style={{
                    width: 11,
                    height: 11,
                    borderRadius: '50%',
                    background: currentPlayer.color,
                    border: '1px solid #1e1e1e',
                  }}
                />
                <span style={{ fontSize: 14.5, fontWeight: 900, color: '#111827' }}>
                  دور {currentPlayer.name} {currentPlayer.inPrison ? '⛓️' : ''}
                </span>
              </div>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: '#15803d' }}>
                {currentPlayer.money} جنيه
              </div>
            </div>

            {phase === 'ready_to_roll' && (
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  disabled={rolling}
                  onClick={onRollDice}
                  className="btn-tactile"
                  style={{
                    padding: '8px 16px',
                    background: '#c81e1e',
                    color: '#fff',
                    fontSize: 14,
                  }}
                >
                  {rolling ? 'جاري الرمي...' : '🎲 ارمي النرد'}
                </button>
                {currentPlayer.inPrison && (
                  <button
                    type="button"
                    disabled={currentPlayer.money < bailAmount}
                    onClick={onPayBail}
                    className="btn-tactile"
                    style={{
                      padding: '8px 10px',
                      background: '#f59e0b',
                      color: '#fff',
                      fontSize: 12,
                    }}
                  >
                    كفالة {bailAmount}
                  </button>
                )}
                {currentPlayer.inPrison && currentPlayer.getOutOfJailCards > 0 && (
                  <button
                    type="button"
                    onClick={onUseJailCard}
                    className="btn-tactile"
                    style={{
                      padding: '8px 10px',
                      background: '#16a34a',
                      color: '#fff',
                      fontSize: 12,
                    }}
                  >
                    بطاقة عفو
                  </button>
                )}
              </div>
            )}

            {phase === 'moving' && (
              <span style={{ fontSize: 13, fontWeight: 800, color: '#475569' }}>جاري التحرك...</span>
            )}

            {phase === 'turn_end' && (
              <button
                type="button"
                onClick={onEndTurn}
                className="btn-tactile"
                style={{
                  padding: '8px 16px',
                  background: '#2563eb',
                  color: '#fff',
                  fontSize: 14,
                }}
              >
                إنهاء الدور ⬅️
              </button>
            )}

            {phase === 'awaiting_debt_resolution' && pendingDebt && (
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  disabled={currentPlayer.money < pendingDebt.amount}
                  onClick={onResolveDebt}
                  className="btn-tactile"
                  style={{ padding: '7px 12px', background: '#16a34a', color: '#fff', fontSize: 12 }}
                >
                  سداد {pendingDebt.amount} ج
                </button>
                <button
                  type="button"
                  onClick={onBankrupt}
                  className="btn-tactile"
                  style={{ padding: '7px 12px', background: '#991b1b', color: '#fff', fontSize: 12 }}
                >
                  إفلاس
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* All 36 Perimeter Tiles */}
      {BOARD_TILES.map((tile) => {
        const prop = properties[tile.id];
        const owner = prop?.ownerId ? players.find((p) => p.id === prop.ownerId) : undefined;
        const playersHere = activePlayers.filter((p) => p.position === tile.id);
        return (
          <TileCell
            key={tile.id}
            tile={tile}
            prop={prop}
            owner={owner}
            playersHere={playersHere}
            currentPlayerId={currentPlayer.id}
            isMoving={phase === 'moving'}
            onClick={() => onTileClick(tile)}
          />
        );
      })}
    </div>
  );
};
