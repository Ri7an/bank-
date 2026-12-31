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
  clubPot: number;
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
          stroke="#2b1b0e"
          strokeWidth="1.6"
        />
        <path
          d="M10 11 Q12 8.5 16 8.5 L21 8.5 Q24 8.5 26 11 L26 14 L9 14 Z"
          fill="rgba(255,255,255,0.35)"
        />
        <path
          d="M11 11.5 L15 9.5 L22 9.5 L25 11.5 L25 14 L10 14 Z"
          fill="#e0f2fe"
          stroke="#2b1b0e"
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
      boxShadow: '0 2px 0 rgba(0,0,0,0.4)',
    }}
  />
);

/** Classic cream-and-brown SVG artwork matching the uploaded board design */
const SpecialTileArtwork: React.FC<{ type: TileData['type'] }> = ({ type }) => {
  switch (type) {
    case 'start':
      return (
        <svg width="36" height="18" viewBox="0 0 42 20">
          <polygon points="2,10 16,2 16,7 40,7 40,13 16,13 16,18" fill="#b91c1c" stroke="#3a2514" strokeWidth="1.2" />
        </svg>
      );
    case 'luck':
      return (
        <svg width="26" height="22" viewBox="0 0 32 26">
          <rect x="2" y="4" width="13" height="13" rx="3" fill="#fff8e1" stroke="#3a2514" strokeWidth="1.5" transform="rotate(-10 8 10)" />
          <circle cx="8" cy="10" r="1.6" fill="#9e2a1c" />
          <rect x="15" y="8" width="13" height="13" rx="3" fill="#fff8e1" stroke="#3a2514" strokeWidth="1.5" transform="rotate(8 21 14)" />
          <circle cx="19" cy="12" r="1.4" fill="#3a2514" />
          <circle cx="24" cy="17" r="1.4" fill="#3a2514" />
        </svg>
      );
    case 'court':
      return (
        <svg width="26" height="22" viewBox="0 0 28 26">
          <line x1="14" y1="3" x2="14" y2="23" stroke="#5c3a1e" strokeWidth="2" />
          <line x1="5" y1="7" x2="23" y2="7" stroke="#5c3a1e" strokeWidth="2" />
          <path d="M5 7 L2 15 L8 15 Z" fill="#d97706" stroke="#5c3a1e" strokeWidth="1.2" />
          <path d="M23 7 L20 15 L26 15 Z" fill="#d97706" stroke="#5c3a1e" strokeWidth="1.2" />
          <rect x="8" y="22" width="12" height="3" rx="1" fill="#5c3a1e" />
        </svg>
      );
    case 'tax':
      return (
        <span style={{ fontSize: 20, fontWeight: 900, color: '#3a2514', lineHeight: 1 }}>£</span>
      );
    case 'station':
      return (
        <svg width="24" height="22" viewBox="0 0 28 28">
          <rect x="6" y="5" width="13" height="19" rx="2" fill="#9e2a1c" stroke="#3a2514" strokeWidth="1.5" />
          <rect x="8" y="8" width="9" height="5" fill="#fef08a" stroke="#3a2514" strokeWidth="1" />
          <path d="M19 10 L23 10 L23 20 Q23 22 21 22" fill="none" stroke="#3a2514" strokeWidth="2" />
        </svg>
      );
    case 'prison':
      return (
        <svg width="30" height="22" viewBox="0 0 34 26">
          <rect x="3" y="2" width="28" height="22" rx="2" fill="#ea580c" stroke="#3a2514" strokeWidth="1.6" />
          <line x1="10" y1="2" x2="10" y2="24" stroke="#3a2514" strokeWidth="2" />
          <line x1="17" y1="2" x2="17" y2="24" stroke="#3a2514" strokeWidth="2" />
          <line x1="24" y1="2" x2="24" y2="24" stroke="#3a2514" strokeWidth="2" />
        </svg>
      );
    case 'rest':
      return (
        <svg width="32" height="22" viewBox="0 0 38 24">
          <rect x="3" y="6" width="32" height="12" rx="4" fill="#b91c1c" stroke="#3a2514" strokeWidth="1.5" />
          <rect x="8" y="8" width="9" height="5" rx="1" fill="#fef3c7" />
          <rect x="20" y="8" width="9" height="5" rx="1" fill="#fef3c7" />
          <circle cx="10" cy="19" r="3" fill="#3a2514" />
          <circle cx="28" cy="19" r="3" fill="#3a2514" />
        </svg>
      );
    case 'express_bus':
      return (
        <svg width="30" height="22" viewBox="0 0 36 26">
          <rect x="4" y="4" width="28" height="15" rx="4" fill="#9e2a1c" stroke="#3a2514" strokeWidth="1.5" />
          <rect x="7" y="7" width="6" height="5" rx="1" fill="#fef3c7" />
          <rect x="15" y="7" width="6" height="5" rx="1" fill="#fef3c7" />
          <rect x="23" y="7" width="6" height="5" rx="1" fill="#fef3c7" />
          <circle cx="10" cy="20" r="2.8" fill="#3a2514" />
          <circle cx="26" cy="20" r="2.8" fill="#3a2514" />
        </svg>
      );
    default:
      return null;
  }
};

/** Ornate vintage corner filigree SVG for the golden center */
const CornerFiligree: React.FC<{ style: React.CSSProperties }> = ({ style }) => (
  <svg
    width="34"
    height="34"
    viewBox="0 0 36 36"
    fill="none"
    style={{ position: 'absolute', pointerEvents: 'none', ...style }}
  >
    <path
      d="M2 2 L18 2 Q10 6 8 12 Q14 10 18 14 Q10 16 6 22 Q2 14 2 2 Z"
      fill="#9e2a1c"
      opacity="0.75"
    />
    <path
      d="M2 2 C12 2 22 4 28 10 M2 2 C2 12 4 22 10 28"
      stroke="#9e2a1c"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

const TileCell: React.FC<{
  tile: TileData;
  prop?: PropertyState;
  owner?: Player;
  playersHere: Player[];
  currentPlayerId: string;
  isMoving: boolean;
  clubPot: number;
  onClick: () => void;
}> = ({ tile, prop, owner, playersHere, currentPlayerId, isMoving, clubPot, onClick }) => {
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
        }}
      >
        {tile.side === 'left' || tile.side === 'right' ? owner.name.slice(0, 5) : owner.name}
      </div>
    ) : null;

    if (tile.side === 'bottom') {
      return (
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2 }}>
          <div style={{ height: 12, background: groupInfo.bg, borderBottom: '1px solid #3a2514' }} />
          {owner && <div style={{ width: '100%', height: 15, borderBottom: '1px solid #3a2514' }}>{ownerRibbon}</div>}
        </div>
      );
    }
    if (tile.side === 'top') {
      return (
        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 2, transform: 'rotate(180deg)' }}>
          <div style={{ height: 12, background: groupInfo.bg, borderBottom: '1px solid #3a2514' }} />
          {owner && <div style={{ width: '100%', height: 15, borderBottom: '1px solid #3a2514' }}>{ownerRibbon}</div>}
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
            <div style={{ width: 15, background: owner.color, color: '#fff', fontSize: 9.5, fontWeight: 700, writingMode: 'vertical-rl', display: 'flex', alignItems: 'center', justifyContent: 'center', borderLeft: '1px solid #3a2514' }}>
              {owner.name}
            </div>
          )}
          <div style={{ width: 12, background: groupInfo.bg, borderLeft: '1px solid #3a2514' }} />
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
          <div style={{ width: 12, background: groupInfo.bg, borderRight: '1px solid #3a2514' }} />
          {owner && (
            <div style={{ width: 15, background: owner.color, color: '#fff', fontSize: 9.5, fontWeight: 700, writingMode: 'vertical-rl', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRight: '1px solid #3a2514' }}>
              {owner.name}
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  // Classic warm parchment tiles matching the uploaded board
  const bg = prop?.mortgaged
    ? '#d9d0b8'
    : tile.type === 'luck'
    ? '#f7e9ba'
    : 'linear-gradient(180deg, #faf3dc 0%, #f1e5bf 100%)';

  const padStyle =
    !isProperty
      ? '3px'
      : tile.side === 'bottom'
      ? `${owner ? 28 : 14}px 2px 3px`
      : tile.side === 'top'
      ? `3px 2px ${owner ? 28 : 14}px`
      : tile.side === 'left'
      ? `3px ${owner ? 28 : 14}px 3px 2px`
      : `3px 2px 3px ${owner ? 28 : 14}px`;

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
        border: '1px solid #3a2514',
        padding: padStyle,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        overflow: 'visible',
        boxShadow:
          playersHere.length > 0
            ? 'inset 0 1px 0 rgba(255,255,255,0.7), inset 0 0 0 2px #d97706'
            : 'inset 0 1px 0 rgba(255,255,255,0.7)',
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
              fontSize: isCorner ? 14 : 13.5,
              fontWeight: 700,
              color: tile.type === 'luck' ? '#9e2a1c' : '#2b1b0e',
              lineHeight: 1.08,
              textAlign: 'center',
            }}
          >
            {tile.name}
          </span>
        )}

        {tile.type === 'rest' && (
          <span style={{ fontSize: 10.5, fontWeight: 700, color: '#15803d' }}>
            الحصالة: {clubPot} ج
          </span>
        )}

        {tile.type === 'station' && tile.price && (
          <span style={{ fontSize: 12, fontWeight: 700, color: '#3a2514' }}>
            {owner ? owner.name : `${tile.price} ج`}
          </span>
        )}

        {isProperty && (
          <>
            <span
              style={{
                fontSize: 15.5,
                fontWeight: 700,
                color: '#2b1b0e',
                WebkitTextStroke: '0.3px #2b1b0e',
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
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: prop?.mortgaged ? '#b91c1c' : '#4a311c',
                  whiteSpace: 'nowrap',
                }}
              >
                {prop?.mortgaged ? 'مرهونة' : `${tile.price} جنيه`}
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
  clubPot,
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
        background: '#3a2514',
        border: '5px solid #3a2514',
        borderRadius: 12,
        boxShadow: '0 8px 0 #1f130a, 0 22px 48px rgba(0,0,0,0.65)',
        overflow: 'hidden',
      }}
    >
      {/* Golden Yellow Classic Center — Exact Match to Uploaded Design */}
      <div
        dir="rtl"
        style={{
          gridColumn: '2 / 11',
          gridRow: '2 / 8',
          background: 'radial-gradient(circle at 50% 48%, #fae064 0%, #f7d348 65%, #eec232 100%)',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 26px',
          boxShadow: 'inset 0 4px 16px rgba(58, 37, 20, 0.16)',
          overflow: 'hidden',
        }}
      >
        {/* Ornate Double Red/Brown Inner Border + Corner Filigree */}
        <div
          style={{
            position: 'absolute',
            inset: 10,
            border: '2px solid #9e2a1c',
            borderRadius: 6,
            pointerEvents: 'none',
          }}
        />
        <CornerFiligree style={{ top: 10, left: 10 }} />
        <CornerFiligree style={{ top: 10, right: 10, transform: 'scaleX(-1)' }} />
        <CornerFiligree style={{ bottom: 10, left: 10, transform: 'scaleY(-1)' }} />
        <CornerFiligree style={{ bottom: 10, right: 10, transform: 'scale(-1, -1)' }} />

        {/* Top: Bold "بنك الحظ" + "BANK EL HAZ" */}
        <div style={{ textAlign: 'center', zIndex: 2, marginTop: 2 }}>
          <div
            style={{
              fontSize: 48,
              fontWeight: 700,
              color: '#b91c1c',
              textShadow:
                '2px 2px 0 #fff8dc, -2px -2px 0 #fff8dc, 2px -2px 0 #fff8dc, -2px 2px 0 #fff8dc, 0 4px 0 #4a1c11',
              lineHeight: 1.05,
            }}
          >
            بنك الحظ
          </div>
          <div
            style={{
              fontSize: 13,
              fontWeight: 700,
              color: '#4a2c16',
              letterSpacing: '2px',
              marginTop: 2,
            }}
          >
            BANK EL HAZ
          </div>
        </div>

        {/* Middle: Left "كارت الحظ" + Domed Bank Building + Right "كارت المحكمة" */}
        <div
          style={{
            width: '100%',
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-around',
            gap: 12,
            zIndex: 2,
          }}
        >
          {/* Right (in RTL): كارت المحكمة */}
          <div
            className={phase === 'awaiting_card' ? 'deck-pulse' : ''}
            style={{
              width: 110,
              height: 126,
              background: '#fbf3d5',
              border: '2px solid #9e2a1c',
              borderRadius: 10,
              padding: 6,
              boxShadow: '3px 4px 0 #d6c598, 4px 5px 0 #3a2514, 0 10px 18px rgba(0,0,0,0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                width: '100%',
                height: '100%',
                border: '1.5px solid #b45309',
                borderRadius: 6,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                color: '#3a2514',
              }}
            >
              <SpecialTileArtwork type="court" />
              <span style={{ fontSize: 15, fontWeight: 700, textAlign: 'center', lineHeight: 1.15 }}>
                كارت
                <br />
                المحكمة
              </span>
            </div>
          </div>

          {/* Center: Classic Domed Bank Building */}
          <img
            src="/bank-dome.jpg"
            alt="بنك الحظ"
            style={{
              width: 220,
              height: 150,
              objectFit: 'contain',
              mixBlendMode: 'multiply',
              pointerEvents: 'none',
            }}
          />

          {/* Left (in RTL): كارت الحظ */}
          <div
            className={phase === 'awaiting_card' ? 'deck-pulse' : ''}
            style={{
              width: 110,
              height: 126,
              background: '#fbf3d5',
              border: '2px solid #9e2a1c',
              borderRadius: 10,
              padding: 6,
              boxShadow: '3px 4px 0 #d6c598, 4px 5px 0 #3a2514, 0 10px 18px rgba(0,0,0,0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                width: '100%',
                height: '100%',
                border: '1.5px solid #b45309',
                borderRadius: 6,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                color: '#9e2a1c',
              }}
            >
              <SpecialTileArtwork type="luck" />
              <span style={{ fontSize: 15, fontWeight: 700, textAlign: 'center', lineHeight: 1.15 }}>
                كارت
                <br />
                الحظ
              </span>
            </div>
          </div>
        </div>

        {/* Bottom: Warm Cream Turn & Dice Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            background: '#fbf3d5',
            border: '2px solid #3a2514',
            borderRadius: 14,
            padding: '7px 16px',
            boxShadow: '0 4px 0 #c9b583, 0 8px 16px rgba(0,0,0,0.22)',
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
                    border: '1px solid #3a2514',
                  }}
                />
                <span style={{ fontSize: 14.5, fontWeight: 700, color: '#2b1b0e' }}>
                  دور {currentPlayer.name} {currentPlayer.inPrison ? '⛓️' : ''}
                </span>
              </div>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: '#15803d' }}>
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
                    background: '#b91c1c',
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
                      background: '#d97706',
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
                      background: '#15803d',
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
              <span style={{ fontSize: 13, fontWeight: 700, color: '#4a311c' }}>جاري التحرك...</span>
            )}

            {phase === 'turn_end' && (
              <button
                type="button"
                onClick={onEndTurn}
                className="btn-tactile"
                style={{
                  padding: '8px 16px',
                  background: '#1d4ed8',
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
                  style={{ padding: '7px 12px', background: '#15803d', color: '#fff', fontSize: 12 }}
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

      {/* All 34 Perimeter Tiles */}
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
            clubPot={clubPot}
            onClick={() => onTileClick(tile)}
          />
        );
      })}
    </div>
  );
};
