import React, { useState } from 'react';
import { BOARD_TILES, EXPRESS_BUS_FARE, getGroupTiles, GROUP_COLORS } from '../data/boardData';
import {
  calculateRent,
  canBuildHouse,
  getEffectiveHouseCost,
  ownsFullGroup,
} from '../engine/gameLogic';
import type { GameCard, GameState, Player, TileData, TradeOffer } from '../types/game';

const ModalBackdrop: React.FC<{ children: React.ReactNode; onClose?: () => void }> = ({
  children,
  onClose,
}) => (
  <div
    onClick={onClose}
    style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(15, 23, 42, 0.16)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 16,
      zIndex: 50,
    }}
  >
    <div
      onClick={(e) => e.stopPropagation()}
      className="card-pop-in"
      style={{
        background: '#fbf6cf',
        border: '3px solid #2c2419',
        borderRadius: 18,
        padding: 16,
        maxWidth: 430,
        width: '100%',
        maxHeight: '72vh',
        overflowY: 'auto',
        boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
      }}
    >
      {children}
    </div>
  </div>
);

export const AuctionModal: React.FC<{
  tile: TileData;
  state: GameState;
  onWin: (winnerId: string, amount: number) => void;
  onCancel: () => void;
}> = ({ tile, state, onWin, onCancel }) => {
  const activePlayers = state.players.filter((p) => !p.bankrupt);
  const startPrice = Math.max(20, Math.floor((tile.price ?? 100) * 0.35));
  const [highestBid, setHighestBid] = useState(0);
  const [highestBidderId, setHighestBidderId] = useState<string | null>(null);
  const [passedIds, setPassedIds] = useState<string[]>([]);

  const remainingBidders = activePlayers.filter((p) => !passedIds.includes(p.id));
  const highestBidder = highestBidderId
    ? activePlayers.find((p) => p.id === highestBidderId)
    : null;
  const groupInfo = tile.group ? GROUP_COLORS[tile.group] : null;

  const placeBid = (player: Player, step: number) => {
    const nextBid = highestBid === 0 ? startPrice : highestBid + step;
    if (player.money < nextBid) return;
    setHighestBid(nextBid);
    setHighestBidderId(player.id);
  };

  const passPlayer = (playerId: string) => {
    const nextPassed = [...passedIds, playerId];
    const stillIn = activePlayers.filter((p) => !nextPassed.includes(p.id));
    if (stillIn.length === 1 && highestBidderId && stillIn[0].id === highestBidderId) {
      onWin(highestBidderId, highestBid);
      return;
    }
    if (stillIn.length === 0) {
      onCancel();
      return;
    }
    setPassedIds(nextPassed);
  };

  return (
    <ModalBackdrop>
      <div
        style={{
          background: groupInfo ? groupInfo.bg : '#dc2626',
          color: groupInfo?.text ?? '#fff',
          padding: '10px 14px',
          borderRadius: 10,
          border: '2px solid #1e293b',
          textAlign: 'center',
          marginBottom: 10,
        }}
      >
        <div style={{ fontSize: 12, fontWeight: 700 }}>🔨 مزاد علني على</div>
        <div style={{ fontSize: 20, fontWeight: 900 }}>{tile.name} (سعرها الأصلي {tile.price} ج)</div>
      </div>

      <div
        style={{
          background: '#fffdf5',
          border: '2px solid #2c2419',
          borderRadius: 10,
          padding: '8px 12px',
          marginBottom: 10,
          textAlign: 'center',
        }}
      >
        {highestBidder ? (
          <div style={{ fontSize: 15, fontWeight: 900, color: '#15803d' }}>
            أعلى عرض: {highestBid} جنيه من {highestBidder.name}
          </div>
        ) : (
          <div style={{ fontSize: 14, fontWeight: 800, color: '#475569' }}>
            المزاد يبدأ من {startPrice} جنيه — مين يفتح الباب؟
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginBottom: 12 }}>
        {remainingBidders.map((p) => {
          const isLeader = p.id === highestBidderId;
          const next20 = highestBid === 0 ? startPrice : highestBid + 20;
          const next50 = highestBid === 0 ? startPrice + 30 : highestBid + 50;
          return (
            <div
              key={p.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: isLeader ? '#dcfce7' : '#fffdf5',
                border: isLeader ? '2px solid #16a34a' : '1.5px solid #cbd5e1',
                borderRadius: 10,
                padding: '6px 8px',
                gap: 6,
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 900 }}>
                <span style={{ color: p.color }}>●</span> {p.name} ({p.money} ج)
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  disabled={isLeader || p.money < next20}
                  onClick={() => placeBid(p, 20)}
                  className="btn-tactile"
                  style={{ padding: '4px 8px', background: '#16a34a', color: '#fff', fontSize: 11.5 }}
                >
                  {highestBid === 0 ? `${next20} ج` : '+20'}
                </button>
                <button
                  type="button"
                  disabled={isLeader || p.money < next50}
                  onClick={() => placeBid(p, 50)}
                  className="btn-tactile"
                  style={{ padding: '4px 8px', background: '#2563eb', color: '#fff', fontSize: 11.5 }}
                >
                  {highestBid === 0 ? `${next50} ج` : '+50'}
                </button>
                <button
                  type="button"
                  disabled={isLeader}
                  onClick={() => passPlayer(p.id)}
                  className="btn-tactile"
                  style={{ padding: '4px 8px', background: '#e2e8f0', color: '#1f1a14', fontSize: 11.5 }}
                >
                  انسحاب
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        {highestBidder && (
          <button
            type="button"
            onClick={() => onWin(highestBidder.id, highestBid)}
            className="btn-tactile"
            style={{ flex: 1, padding: '10px 0', background: '#16a34a', color: '#fff', fontSize: 14 }}
          >
            🔨 ترسية لـ {highestBidder.name} ({highestBid} ج)
          </button>
        )}
        <button
          type="button"
          onClick={onCancel}
          className="btn-tactile"
          style={{ flex: 1, padding: '10px 0', background: '#e2e8f0', color: '#1f1a14', fontSize: 14 }}
        >
          إلغاء المزاد
        </button>
      </div>
    </ModalBackdrop>
  );
};

export const BuyPropertyModal: React.FC<{
  tile: TileData;
  player: Player;
  onBuy: () => void;
  onSkip: () => void;
}> = ({ tile, player, onBuy, onSkip }) => {
  const groupInfo = tile.group ? GROUP_COLORS[tile.group] : null;
  const canAfford = (tile.price ?? 0) <= player.money;

  return (
    <ModalBackdrop>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          background: player.color,
          color: '#fff',
          padding: '5px 10px',
          borderRadius: 10,
          border: '2px solid #2c2419',
          fontSize: 13,
          fontWeight: 900,
          marginBottom: 10,
        }}
      >
        <span>{player.tokenIcon}</span>
        <span>عرض شراء لـ {player.name} (رصيدك: {player.money} ج)</span>
      </div>

      <div
        style={{
          border: `3px solid ${player.color}`,
          borderRadius: 12,
          overflow: 'hidden',
          background: '#fffdf5',
          marginBottom: 14,
          boxShadow: `0 6px 16px ${player.color}33`,
        }}
      >
        <div
          style={{
            background: groupInfo ? groupInfo.bg : '#dc2626',
            color: groupInfo?.text ?? '#fff',
            padding: '12px 16px',
            textAlign: 'center',
            borderBottom: '2px solid #2c2419',
          }}
        >
          <div style={{ fontSize: 12, opacity: 0.9 }}>صك ملكية متاح للشراء</div>
          <div style={{ fontSize: 22, fontWeight: 900 }}>{tile.name}</div>
        </div>

        <div style={{ padding: 14, fontSize: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontWeight: 800 }}>
            <span>سعر الشراء:</span>
            <span style={{ color: '#15803d', fontSize: 17 }}>{tile.price} جنيه</span>
          </div>
          {tile.rents && (
            <div style={{ borderTop: '1px dashed #cbd5e1', paddingTop: 8, fontSize: 13 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>الإيجار الأساسي:</span>
                <b>{tile.rents[0]} جنيه</b>
              </div>
              {tile.type === 'property' && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>عند امتلاك المجموعة كاملة:</span>
                    <b>{tile.rents[0] * 2} جنيه</b>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>بيت 1 / بيتين / 3 / 4:</span>
                    <b>{tile.rents.slice(1, 5).join(' / ')}</b>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>فندق:</span>
                    <b>{tile.rents[5]} جنيه</b>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, color: '#475569' }}>
                    <span>تكلفة بناء البيت:</span>
                    <b>{tile.houseCost} جنيه</b>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10 }}>
        <button
          type="button"
          onClick={onBuy}
          disabled={!canAfford}
          className="btn-tactile"
          style={{ flex: 1, padding: '11px 0', background: '#16a34a', color: '#fff', fontSize: 15 }}
        >
          {canAfford ? `شراء (${tile.price} ج)` : 'رصيدك لا يكفي'}
        </button>
        <button
          type="button"
          onClick={onSkip}
          className="btn-tactile"
          style={{ flex: 1, padding: '11px 0', background: '#e2e8f0', color: '#1f1a14', fontSize: 15 }}
        >
          تجاهل
        </button>
      </div>
    </ModalBackdrop>
  );
};

export const CardModal: React.FC<{
  card: GameCard;
  onConfirm: () => void;
}> = ({ card, onConfirm }) => {
  const isLuck = card.deck === 'luck';
  return (
    <ModalBackdrop>
      <div
        style={{
          background: isLuck ? 'linear-gradient(145deg, #fef9c3, #fde047)' : 'linear-gradient(145deg, #ecfccb, #bef264)',
          border: '3px solid #2c2419',
          borderRadius: 14,
          padding: 18,
          textAlign: 'center',
          marginBottom: 14,
        }}
      >
        <div style={{ fontSize: 34, marginBottom: 4 }}>{isLuck ? '🎲' : '⚖️'}</div>
        <div
          style={{
            fontSize: 13,
            fontWeight: 900,
            color: isLuck ? '#dc2626' : '#15803d',
            marginBottom: 6,
          }}
        >
          {isLuck ? 'حظك اليوم' : 'محاكمة'}
        </div>
        <div style={{ fontSize: 20, fontWeight: 900, marginBottom: 8 }}>{card.title}</div>
        <div style={{ fontSize: 15, fontWeight: 700, color: '#334155' }}>{card.description}</div>
      </div>

      <button
        type="button"
        onClick={onConfirm}
        className="btn-tactile"
        style={{
          width: '100%',
          padding: '11px 0',
          background: isLuck ? '#dc2626' : '#15803d',
          color: '#fff',
          fontSize: 16,
        }}
      >
        تنفيذ
      </button>
    </ModalBackdrop>
  );
};

export const ExpressBusModal: React.FC<{
  player: Player;
  onSelect: (tileId: number | null) => void;
}> = ({ player, onSelect }) => {
  const canPay = player.money >= EXPRESS_BUS_FARE;
  const destinations = BOARD_TILES.filter((t) => t.type !== 'express_bus' && t.type !== 'prison');

  return (
    <ModalBackdrop>
      <h3 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 900 }}>🚌 الأتوبيس السريع</h3>
      <p style={{ margin: '0 0 12px', fontSize: 13, fontWeight: 700, color: '#475569' }}>
        تقدر تدفع {EXPRESS_BUS_FARE} جنيه وتسافر لأي خانة على البورد، أو تكمل عادي مجاناً.
      </p>

      {canPay && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 6,
            maxHeight: 230,
            overflowY: 'auto',
            marginBottom: 14,
            padding: 2,
          }}
        >
          {destinations.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelect(t.id)}
              className="btn-tactile"
              style={{
                padding: '7px 4px',
                fontSize: 12,
                background: '#fffdf5',
                color: '#1f1a14',
              }}
            >
              {t.name}
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => onSelect(null)}
        className="btn-tactile"
        style={{ width: '100%', padding: '10px 0', background: '#e2e8f0', color: '#1f1a14', fontSize: 15 }}
      >
        استراحة هنا مجاناً
      </button>
    </ModalBackdrop>
  );
};

export const PropertiesModal: React.FC<{
  state: GameState;
  onBuild: (tileId: number) => void;
  onSellHouse: (tileId: number) => void;
  onMortgage: (tileId: number) => void;
  onUnmortgage: (tileId: number) => void;
  onClose: () => void;
}> = ({ state, onBuild, onSellHouse, onMortgage, onUnmortgage, onClose }) => {
  const player = state.players[state.currentPlayerIndex];
  const ownedTiles = BOARD_TILES.filter((t) => state.properties[t.id]?.ownerId === player.id);

  return (
    <ModalBackdrop onClose={onClose}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h3 style={{ margin: 0, fontSize: 20, fontWeight: 900 }}>🏘️ أملاك {player.name}</h3>
        <button
          type="button"
          onClick={onClose}
          className="btn-tactile"
          style={{ padding: '4px 12px', background: '#e2e8f0', fontSize: 13 }}
        >
          إغلاق
        </button>
      </div>

      {ownedTiles.length === 0 ? (
        <p style={{ textAlign: 'center', fontWeight: 700, color: '#64748b', padding: 20 }}>
          لسه معندكش أملاك حالياً.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {ownedTiles.map((tile) => {
            const prop = state.properties[tile.id];
            const groupInfo = tile.group ? GROUP_COLORS[tile.group] : null;
            const fullGroup = tile.group ? ownsFullGroup(state.properties, player.id, tile.group) : false;
            const buildable = canBuildHouse(state, player.id, tile.id);
            const houseCost = getEffectiveHouseCost(tile, state.seasonEvent);
            const unmortgageCost = tile.price ? Math.ceil(tile.price * 0.55) : 0;
            const missingInGroup =
              tile.group && !fullGroup
                ? getGroupTiles(tile.group).filter((gt) => state.properties[gt.id]?.ownerId !== player.id)
                : [];

            return (
              <div
                key={tile.id}
                style={{
                  background: '#fffdf5',
                  border: '2px solid #2c2419',
                  borderRadius: 10,
                  padding: '8px 10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      width: 14,
                      height: 28,
                      borderRadius: 4,
                      background: groupInfo ? groupInfo.bg : '#dc2626',
                      border: '1px solid #2c2419',
                    }}
                  />
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 14 }}>
                      {tile.name}{' '}
                      {prop.mortgaged && <span style={{ color: '#dc2626', fontSize: 12 }}>(مرهونة)</span>}
                    </div>
                    <div style={{ fontSize: 12, color: '#475569' }}>
                      {prop.houses === 5
                        ? '🏨 فندق'
                        : prop.houses > 0
                        ? `🏠 ${prop.houses} بيوت`
                        : fullGroup
                        ? '✨ مجموعة كاملة (جاهزة للبناء)'
                        : `إيجار: ${calculateRent(tile, state.properties, state.seasonEvent)} ج`}
                    </div>
                    {missingInGroup.length > 0 && (
                      <div style={{ fontSize: 10.5, color: '#b45309', fontWeight: 700 }}>
                        فاضلك:{' '}
                        {missingInGroup
                          .map((m) => {
                            const oId = state.properties[m.id]?.ownerId;
                            const o = oId ? state.players.find((p) => p.id === oId) : null;
                            return `${m.name} (${o ? `مع ${o.name}` : 'متاحة'})`;
                          })
                          .join('، ')}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  {tile.type === 'property' && !prop.mortgaged && (
                    <>
                      <button
                        type="button"
                        disabled={!buildable}
                        onClick={() => onBuild(tile.id)}
                        className="btn-tactile"
                        style={{ padding: '4px 8px', fontSize: 11, background: '#16a34a', color: '#fff' }}
                      >
                        + بناء ({houseCost} ج)
                      </button>
                      {prop.houses > 0 && (
                        <button
                          type="button"
                          onClick={() => onSellHouse(tile.id)}
                          className="btn-tactile"
                          style={{ padding: '4px 8px', fontSize: 11, background: '#f59e0b', color: '#fff' }}
                        >
                          بيع بيت
                        </button>
                      )}
                    </>
                  )}
                  {!prop.mortgaged && prop.houses === 0 && (
                    <button
                      type="button"
                      onClick={() => onMortgage(tile.id)}
                      className="btn-tactile"
                      style={{ padding: '4px 8px', fontSize: 11, background: '#64748b', color: '#fff' }}
                    >
                      رهن (+{Math.floor((tile.price ?? 0) / 2)})
                    </button>
                  )}
                  {prop.mortgaged && (
                    <button
                      type="button"
                      disabled={player.money < unmortgageCost}
                      onClick={() => onUnmortgage(tile.id)}
                      className="btn-tactile"
                      style={{ padding: '4px 8px', fontSize: 11, background: '#2563eb', color: '#fff' }}
                    >
                      فك رهن ({unmortgageCost})
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </ModalBackdrop>
  );
};

export const TradeModal: React.FC<{
  state: GameState;
  onExecute: (offer: TradeOffer) => void;
  onClose: () => void;
}> = ({ state, onExecute, onClose }) => {
  const current = state.players[state.currentPlayerIndex];
  const others = state.players.filter((p) => p.id !== current.id && !p.bankrupt);
  const [targetId, setTargetId] = useState(others[0]?.id ?? '');
  const [offerMoney, setOfferMoney] = useState(0);
  const [requestMoney, setRequestMoney] = useState(0);
  const [offerTileIds, setOfferTileIds] = useState<number[]>([]);
  const [requestTileIds, setRequestTileIds] = useState<number[]>([]);
  const [awaitingApproval, setAwaitingApproval] = useState(false);

  const target = others.find((p) => p.id === targetId);
  const myTiles = BOARD_TILES.filter(
    (t) => state.properties[t.id]?.ownerId === current.id && state.properties[t.id]?.houses === 0
  );
  const theirTiles = target
    ? BOARD_TILES.filter(
        (t) => state.properties[t.id]?.ownerId === target.id && state.properties[t.id]?.houses === 0
      )
    : [];

  const toggleId = (list: number[], setList: (v: number[]) => void, id: number) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  if (others.length === 0) return null;

  return (
    <ModalBackdrop onClose={onClose}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h3 style={{ margin: 0, fontSize: 19, fontWeight: 900 }}>🤝 صفقة تبادل</h3>
        <button
          type="button"
          onClick={onClose}
          className="btn-tactile"
          style={{ padding: '4px 12px', background: '#e2e8f0', fontSize: 13 }}
        >
          إغلاق
        </button>
      </div>

      {awaitingApproval && target ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            style={{
              background: '#fffdf5',
              border: `2.5px solid ${target.color}`,
              borderRadius: 12,
              padding: 14,
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: 16, fontWeight: 900, marginBottom: 6 }}>
              📢 يا {target.name}، {current.name} بيعرض عليك صفقة!
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: '#15803d', marginBottom: 6 }}>
              هتاخد:{' '}
              {offerMoney > 0 ? `${offerMoney} جنيه` : ''}
              {offerMoney > 0 && offerTileIds.length > 0 ? ' + ' : ''}
              {offerTileIds.length > 0
                ? offerTileIds.map((id) => BOARD_TILES[id].name).join('، ')
                : offerMoney === 0
                ? 'مفيش'
                : ''}
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: '#dc2626' }}>
              وهتدي:{' '}
              {requestMoney > 0 ? `${requestMoney} جنيه` : ''}
              {requestMoney > 0 && requestTileIds.length > 0 ? ' + ' : ''}
              {requestTileIds.length > 0
                ? requestTileIds.map((id) => BOARD_TILES[id].name).join('، ')
                : requestMoney === 0
                ? 'مفيش'
                : ''}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              onClick={() => {
                onExecute({
                  fromPlayerId: current.id,
                  toPlayerId: target.id,
                  offerMoney,
                  requestMoney,
                  offerTileIds,
                  requestTileIds,
                });
                onClose();
              }}
              className="btn-tactile"
              style={{ flex: 1, padding: '11px 0', background: '#16a34a', color: '#fff', fontSize: 15 }}
            >
              ✅ موافق على الصفقة
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn-tactile"
              style={{ flex: 1, padding: '11px 0', background: '#dc2626', color: '#fff', fontSize: 15 }}
            >
              ❌ رافض
            </button>
          </div>
        </div>
      ) : (
        <>
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 4 }}>التبادل مع:</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {others.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setTargetId(p.id);
                    setRequestTileIds([]);
                  }}
                  className="btn-tactile"
                  style={{
                    padding: '6px 10px',
                    fontSize: 13,
                    background: targetId === p.id ? p.color : '#fff',
                    color: targetId === p.id ? '#fff' : '#1f1a14',
                  }}
                >
                  {p.tokenIcon} {p.name}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
            <div style={{ background: '#fffdf5', border: '2px solid #2c2419', borderRadius: 10, padding: 8 }}>
              <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 6 }}>عرضي ({current.name})</div>
              <label style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                فلوس (جنيه):
                <input
                  type="number"
                  min={0}
                  max={current.money}
                  value={offerMoney}
                  onChange={(e) => setOfferMoney(Math.max(0, Number(e.target.value)))}
                  style={{ width: '100%', padding: 4, marginTop: 2, borderRadius: 6, border: '1px solid #94a3b8' }}
                />
              </label>
              <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>أملاكي:</div>
              <div style={{ maxHeight: 110, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
                {myTiles.map((t) => (
                  <label key={t.id} style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <input
                      type="checkbox"
                      checked={offerTileIds.includes(t.id)}
                      onChange={() => toggleId(offerTileIds, setOfferTileIds, t.id)}
                    />
                    {t.name}
                  </label>
                ))}
              </div>
            </div>

            <div style={{ background: '#fffdf5', border: '2px solid #2c2419', borderRadius: 10, padding: 8 }}>
              <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 6 }}>طلبي ({target?.name})</div>
              <label style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                فلوس (جنيه):
                <input
                  type="number"
                  min={0}
                  max={target?.money ?? 0}
                  value={requestMoney}
                  onChange={(e) => setRequestMoney(Math.max(0, Number(e.target.value)))}
                  style={{ width: '100%', padding: 4, marginTop: 2, borderRadius: 6, border: '1px solid #94a3b8' }}
                />
              </label>
              <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>أملاكه:</div>
              <div style={{ maxHeight: 110, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
                {theirTiles.map((t) => (
                  <label key={t.id} style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <input
                      type="checkbox"
                      checked={requestTileIds.includes(t.id)}
                      onChange={() => toggleId(requestTileIds, setRequestTileIds, t.id)}
                    />
                    {t.name}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={
              !target ||
              offerMoney > current.money ||
              requestMoney > (target?.money ?? 0) ||
              (offerMoney === 0 && requestMoney === 0 && offerTileIds.length === 0 && requestTileIds.length === 0)
            }
            onClick={() => setAwaitingApproval(true)}
            className="btn-tactile"
            style={{ width: '100%', padding: '11px 0', background: '#2563eb', color: '#fff', fontSize: 15 }}
          >
            إرسال العرض لـ {target?.name} للموافقة
          </button>
        </>
      )}
    </ModalBackdrop>
  );
};

export const TileInfoModal: React.FC<{
  tile: TileData;
  state: GameState;
  onClose: () => void;
}> = ({ tile, state, onClose }) => {
  const prop = state.properties[tile.id];
  const owner = prop?.ownerId ? state.players.find((p) => p.id === prop.ownerId) : null;
  const groupInfo = tile.group ? GROUP_COLORS[tile.group] : null;
  const isPropertyOrStation = tile.type === 'property' || tile.type === 'station';
  const fullGroup =
    owner && tile.group ? ownsFullGroup(state.properties, owner.id, tile.group) : false;
  const houses = prop?.houses ?? 0;

  const getCurrentLevelLabel = () => {
    if (!owner) return 'متاحة للشراء';
    if (prop?.mortgaged) return 'مرهونة (الإيجار 0)';
    if (houses === 5) return '🏨 فندق';
    if (houses > 0) return `🏠 ${houses} ${houses === 1 ? 'بيت' : 'بيوت'}`;
    if (fullGroup) return '✨ مجموعة مكتملة (إيجار ×2)';
    return 'بدون مباني (الإيجار الأساسي)';
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        zIndex: 60,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          display: 'flex',
          background: '#ffffff',
          borderRadius: 18,
          overflow: 'hidden',
          boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
          border: '2px solid #e2e8f0',
          maxWidth: isPropertyOrStation ? 510 : 380,
          width: '100%',
        }}
      >
        {/* Close X button */}
        <button
          type="button"
          onClick={onClose}
          style={{
            position: 'absolute',
            top: 10,
            left: 10,
            width: 32,
            height: 32,
            borderRadius: '50%',
            background: '#1e293b',
            color: '#fff',
            border: 'none',
            fontSize: 16,
            fontWeight: 900,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 2,
          }}
        >
          ✕
        </button>

        {/* Main Deed Card */}
        <div style={{ flex: 1.35, padding: 16 }}>
          <div
            style={{
              background: groupInfo ? groupInfo.bg : '#334155',
              color: groupInfo?.text ?? '#fff',
              padding: '12px 10px',
              borderRadius: 10,
              border: '2px solid #1e293b',
              textAlign: 'center',
              marginBottom: 10,
            }}
          >
            <div style={{ fontSize: 20, fontWeight: 900 }}>{tile.name}</div>
            {owner && (
              <div style={{ fontSize: 12, fontWeight: 700, marginTop: 2, opacity: 0.92 }}>
                المالك: {owner.name}
              </div>
            )}
          </div>

          {isPropertyOrStation && (
            <div
              style={{
                background: owner ? '#fef9c3' : '#f1f5f9',
                border: '1.5px solid #cbd5e1',
                borderRadius: 8,
                padding: '5px 10px',
                marginBottom: 10,
                fontSize: 12.5,
                fontWeight: 800,
                textAlign: 'center',
                color: '#0f172a',
              }}
            >
              الحالة الحالية: {getCurrentLevelLabel()}
            </div>
          )}

          {isPropertyOrStation && tile.price ? (
            <div style={{ fontSize: 13, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  background: '#f1f5f9',
                  padding: '4px 8px',
                  borderRadius: 6,
                  fontWeight: 800,
                }}
              >
                <span>سعر الشراء</span>
                <span>{tile.price} ج</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 8px', fontWeight: 700 }}>
                <span>قيمة الرهن</span>
                <span>{Math.floor(tile.price / 2)} ج</span>
              </div>

              {tile.rents && (
                <div style={{ borderTop: '1px solid #e2e8f0', marginTop: 4, paddingTop: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '2px 8px',
                      borderRadius: 6,
                      background: owner && !prop?.mortgaged && houses === 0 && !fullGroup ? '#dcfce7' : 'transparent',
                      border: owner && !prop?.mortgaged && houses === 0 && !fullGroup ? '1.5px solid #16a34a' : '1.5px solid transparent',
                    }}
                  >
                    <span>الإيجار الأساسي</span>
                    <b>{tile.rents[0]} ج</b>
                  </div>
                  {tile.type === 'property' && (
                    <>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '2px 8px',
                          borderRadius: 6,
                          background: owner && !prop?.mortgaged && houses === 0 && fullGroup ? '#dcfce7' : 'transparent',
                          border: owner && !prop?.mortgaged && houses === 0 && fullGroup ? '1.5px solid #16a34a' : '1.5px solid transparent',
                        }}
                      >
                        <span>عند اكتمال المجموعة</span>
                        <b>{tile.rents[0] * 2} ج</b>
                      </div>
                      {[1, 2, 3, 4].map((h) => {
                        const active = Boolean(owner && !prop?.mortgaged && houses === h);
                        return (
                          <div
                            key={h}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              padding: '2px 8px',
                              alignItems: 'center',
                              borderRadius: 6,
                              background: active ? '#dcfce7' : 'transparent',
                              border: active ? '1.5px solid #16a34a' : '1.5px solid transparent',
                            }}
                          >
                            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              الإيجار مع
                              <span style={{ background: '#16a34a', color: '#fff', fontSize: 10, fontWeight: 900, padding: '1px 6px', borderRadius: 4 }}>
                                🏠 {h}
                              </span>
                            </span>
                            <b>{tile.rents![h]} ج</b>
                          </div>
                        );
                      })}
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '2px 8px',
                          alignItems: 'center',
                          borderRadius: 6,
                          background: owner && !prop?.mortgaged && houses === 5 ? '#fee2e2' : 'transparent',
                          border: owner && !prop?.mortgaged && houses === 5 ? '1.5px solid #dc2626' : '1.5px solid transparent',
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          الإيجار مع
                          <span style={{ background: '#dc2626', color: '#fff', fontSize: 10, fontWeight: 900, padding: '1px 6px', borderRadius: 4 }}>
                            🏨 فندق
                          </span>
                        </span>
                        <b>{tile.rents[5]} ج</b>
                      </div>
                    </>
                  )}
                </div>
              )}

              {tile.houseCost && (
                <div style={{ borderTop: '1px solid #e2e8f0', marginTop: 4, paddingTop: 6, fontSize: 12, color: '#475569', display: 'flex', justifyContent: 'space-between', paddingInline: 8 }}>
                  <span>🏠 تكلفة البيت / 🏨 الفندق:</span>
                  <b>{tile.houseCost} ج</b>
                </div>
              )}
            </div>
          ) : (
            <p style={{ textAlign: 'center', fontWeight: 700, fontSize: 14, color: '#334155', margin: '14px 0' }}>
              {tile.type === 'start' && 'عند المرور أو الوقوف هنا تقبض 200 جنيه من البنك.'}
              {tile.type === 'prison' && 'الوقوف هنا يدخلك السجن (كفالة 50 جنيه أو رمي دوبل).'}
              {tile.type === 'express_bus' && 'الأتوبيس السريع: يطير بيك عشوائياً لأي مكان على الخريطة!'}
              {tile.type === 'rest' && 'نادي الحظ — رسوم الدخول 50 جنيه عند الوقوف هنا.'}
              {tile.type === 'luck' && 'اسحب كارت حظك اليوم!'}
              {tile.type === 'court' && 'اسحب كارت محاكمة!'}
              {tile.type === 'tax' && 'ضرائب! بتدفع مبلغ عشوائي من 50 إلى 200 جنيه للبنك.'}
            </p>
          )}
        </div>

        {/* Right Stats Panel (Earned & Landed on) */}
        {isPropertyOrStation && (
          <div
            style={{
              flex: 0.75,
              background: '#f8fafc',
              borderRight: '2px solid #e2e8f0',
              padding: '44px 14px 16px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              gap: 18,
              textAlign: 'center',
            }}
          >
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b', marginBottom: 4 }}>
                الأرباح المحققة
              </div>
              <div style={{ fontSize: 24, fontWeight: 900, color: '#16a34a' }}>
                {prop?.earnedMoney ?? 0} ج
              </div>
            </div>

            <div style={{ height: 2, background: '#cbd5e1', width: '80%', margin: '0 auto' }} />

            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b', marginBottom: 4 }}>
                مرات الوقوف
              </div>
              <div style={{ fontSize: 26, fontWeight: 900, color: '#1e293b' }}>
                {prop?.landedCount ?? 0}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const WinnerModal: React.FC<{
  winner: Player;
  state: GameState;
  onNewGame: () => void;
}> = ({ winner, state, onNewGame }) => {
  const ownedTiles = BOARD_TILES.filter((t) => state.properties[t.id]?.ownerId === winner.id);
  let assetsValue = 0;
  for (const t of ownedTiles) {
    const prop = state.properties[t.id];
    if (t.price) {
      assetsValue += prop.mortgaged ? Math.floor(t.price / 2) : t.price;
    }
    if (prop.houses > 0 && t.houseCost) {
      assetsValue += prop.houses * t.houseCost;
    }
  }
  const totalWealth = winner.money + assetsValue;

  return (
    <ModalBackdrop>
      <div style={{ textAlign: 'center', padding: 6 }}>
        <div style={{ fontSize: 48, marginBottom: 4 }}>🏆</div>
        <h2 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 900, color: '#dc2626' }}>
          مبروك الفوز يا {winner.name}!
        </h2>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 8,
            marginBottom: 12,
          }}
        >
          <div style={{ background: '#fffdf5', border: '2px solid #2c2419', borderRadius: 10, padding: '8px 4px' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b' }}>الكاش</div>
            <div style={{ fontSize: 16, fontWeight: 900, color: '#16a34a' }}>{winner.money} ج</div>
          </div>
          <div style={{ background: '#fffdf5', border: '2px solid #2c2419', borderRadius: 10, padding: '8px 4px' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b' }}>قيمة الأملاك</div>
            <div style={{ fontSize: 16, fontWeight: 900, color: '#2563eb' }}>{assetsValue} ج</div>
          </div>
          <div style={{ background: '#fef08a', border: '2px solid #2c2419', borderRadius: 10, padding: '8px 4px' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#4a3d2a' }}>إجمالي الثروة</div>
            <div style={{ fontSize: 16, fontWeight: 900, color: '#dc2626' }}>{totalWealth} ج</div>
          </div>
        </div>

        <div
          style={{
            background: '#fffdf5',
            border: '2px solid #2c2419',
            borderRadius: 12,
            padding: 10,
            marginBottom: 14,
            textAlign: 'right',
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 6 }}>
            🏘️ كل أملاك {winner.name} ({ownedTiles.length}):
          </div>
          {ownedTiles.length === 0 ? (
            <div style={{ fontSize: 12, color: '#64748b', textAlign: 'center' }}>بدون أملاك</div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, maxHeight: 110, overflowY: 'auto' }}>
              {ownedTiles.map((t) => {
                const prop = state.properties[t.id];
                const groupColor = t.group ? GROUP_COLORS[t.group].bg : '#dc2626';
                return (
                  <span
                    key={t.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 11.5,
                      fontWeight: 800,
                      padding: '2px 7px',
                      borderRadius: 99,
                      background: '#f1f5f9',
                      border: '1px solid #cbd5e1',
                    }}
                  >
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: groupColor }} />
                    {t.name}
                    {prop.houses === 5 ? ' 🏨' : prop.houses > 0 ? ` 🏠${prop.houses}` : ''}
                    {prop.mortgaged ? ' (مرهونة)' : ''}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onNewGame}
          className="btn-tactile"
          style={{ width: '100%', padding: '12px 0', background: '#16a34a', color: '#fff', fontSize: 17 }}
        >
          لعب دور جديد
        </button>
      </div>
    </ModalBackdrop>
  );
};
