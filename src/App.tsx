import { useEffect, useRef, useState } from 'react';
import {
  BAIL_AMOUNT,
  BOARD_TILES,
  PRISON_TILE_ID,
  START_SALARY,
  TOTAL_TILES,
} from './data/boardData';
import {
  addLog,
  advanceTurn,
  applyActiveCard,
  buildHouse,
  buyProperty,
  cancelAuction,
  createInitialState,
  declareBankruptcy,
  executeTrade,
  mortgageProperty,
  payBail,
  resolveLanding,
  resolvePendingDebt,
  sellHouse,
  skipBuyProperty,
  unmortgageProperty,
  useExpressBus,
  useJailCard,
  winAuction,
} from './engine/gameLogic';
import type { GameState, TileData } from './types/game';
import { sound } from './utils/sound';
import { BoardView } from './components/BoardView';
import { SetupScreen } from './components/SetupScreen';
import {
  AuctionModal,
  BuyPropertyModal,
  CardModal,
  ExpressBusModal,
  PropertiesModal,
  TileInfoModal,
  TradeModal,
  WinnerModal,
} from './components/Modals';

const SAVE_KEY = 'bank_el_haz_save_v1';

export function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [hasSavedGame, setHasSavedGame] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showProperties, setShowProperties] = useState(false);
  const [showTrade, setShowTrade] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const [selectedTile, setSelectedTile] = useState<TileData | null>(null);
  const [bannerEvent, setBannerEvent] = useState<{
    type: 'prison' | 'bus' | 'start' | 'turn';
    text: string;
    color?: string;
  } | null>(null);
  const stepsLeftRef = useRef(0);
  const prevMoneyRef = useRef<Record<string, number>>({});
  const deltaQueueRef = useRef<Record<string, Array<{ amount: number; key: number }>>>({});
  const deltaTimerRef = useRef<Record<string, number>>({});
  const [moneyDeltas, setMoneyDeltas] = useState<Record<string, { amount: number; key: number }>>({});

  const playNextDelta = (playerId: string) => {
    const queue = deltaQueueRef.current[playerId];
    if (!queue || queue.length === 0) {
      delete deltaTimerRef.current[playerId];
      setMoneyDeltas((curr) => {
        if (!curr[playerId]) return curr;
        const copy = { ...curr };
        delete copy[playerId];
        return copy;
      });
      return;
    }

    const next = queue.shift()!;
    setMoneyDeltas((curr) => ({ ...curr, [playerId]: next }));
    deltaTimerRef.current[playerId] = window.setTimeout(() => {
      playNextDelta(playerId);
    }, 1700);
  };

  useEffect(() => {
    if (!gameState) {
      prevMoneyRef.current = {};
      deltaQueueRef.current = {};
      Object.values(deltaTimerRef.current).forEach((t) => window.clearTimeout(t));
      deltaTimerRef.current = {};
      setMoneyDeltas({});
      return;
    }
    const now = Date.now();
    let idxOffset = 0;
    for (const p of gameState.players) {
      const prevAmt = prevMoneyRef.current[p.id];
      if (prevAmt !== undefined && prevAmt !== p.money) {
        const delta = p.money - prevAmt;
        if (!deltaQueueRef.current[p.id]) deltaQueueRef.current[p.id] = [];
        deltaQueueRef.current[p.id].push({ amount: delta, key: now + idxOffset++ });
        if (!deltaTimerRef.current[p.id]) {
          playNextDelta(p.id);
        }
      }
      prevMoneyRef.current[p.id] = p.money;
    }
  }, [gameState]);

  const triggerBanner = (
    type: 'prison' | 'bus' | 'start' | 'turn',
    text: string,
    color?: string
  ) => {
    setBannerEvent({ type, text, color });
    setTimeout(() => setBannerEvent(null), 1700);
  };

  // Keep tablet screen awake while playing
  useEffect(() => {
    let wakeLock: { release: () => Promise<void> } | null = null;
    const requestWakeLock = async () => {
      try {
        const nav = navigator as unknown as {
          wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        if (nav.wakeLock) {
          wakeLock = await nav.wakeLock.request('screen');
        }
      } catch {
        // WakeLock not supported or denied
      }
    };
    requestWakeLock();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') requestWakeLock();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      wakeLock?.release().catch(() => {});
    };
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as GameState;
        if (parsed && parsed.started && parsed.phase !== 'game_over') {
          setHasSavedGame(true);
        }
      }
    } catch {
      // ignore invalid storage
    }
  }, []);

  useEffect(() => {
    if (gameState && gameState.started) {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(gameState));
      } catch {
        // ignore storage quota errors
      }
    }
  }, [gameState]);

  const handleResumeSaved = () => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        setGameState(JSON.parse(raw) as GameState);
      }
    } catch {
      setHasSavedGame(false);
    }
  };

  const handleStartNew = (
    players: Array<{ name: string; color: string; tokenIcon: string }>,
    startingMoney: number,
    quickMode: boolean
  ) => {
    const fresh = createInitialState(players, startingMoney, quickMode);
    setGameState(fresh);
    setHasSavedGame(true);
  };

  const handleToggleMute = () => {
    sound.muted = !muted;
    setMuted(!muted);
  };

  // Drive pawn step-by-step movement cleanly in useEffect (safe in React StrictMode)
  useEffect(() => {
    if (!gameState || gameState.phase !== 'moving') return;
    if (stepsLeftRef.current <= 0) return;

    const timer = window.setTimeout(() => {
      stepsLeftRef.current -= 1;
      const done = stepsLeftRef.current <= 0;
      sound.playStep();

      setGameState((prev) => {
        if (!prev || prev.phase !== 'moving') return prev;
        const players = prev.players.map((p) => ({ ...p }));
        const mover = players[prev.currentPlayerIndex];
        const nextPos = (mover.position + 1) % TOTAL_TILES;
        let logs = prev.logs;

        if (nextPos === 0) {
          mover.laps = (mover.laps ?? 0) + 1;
          const isLapBonus = mover.laps > 0 && mover.laps % 3 === 0;
          const bonus = isLapBonus ? 150 : 0;
          mover.money += START_SALARY + bonus;
          sound.playCash();
          if (isLapBonus) {
            triggerBanner(
              'start',
              `🏆 ${mover.name} كمل ${mover.laps} لفات! +${START_SALARY + bonus} جنيه`
            );
            logs = addLog(
              logs,
              `🏆 ${mover.name} كمل ${mover.laps} لفات وقبض ${START_SALARY} + بونص ${bonus} جنيه!`,
              'success'
            );
          } else {
            triggerBanner('start', `💵 +${START_SALARY} جنيه! ${mover.name} عدّى على البداية`);
            logs = addLog(
              logs,
              `${mover.name} عدى على البداية (لفة ${mover.laps}) وقبض ${START_SALARY} جنيه!`,
              'money'
            );
          }
        }
        mover.position = nextPos;

        if (done) {
          const landedTile = BOARD_TILES[nextPos];
          const landed = resolveLanding({ ...prev, players, logs }, nextPos);
          if (landed.phase === 'awaiting_card') sound.playCard();
          if (landedTile.type === 'express_bus') {
            const destTile = BOARD_TILES[landed.players[landed.currentPlayerIndex].position];
            triggerBanner('bus', `🚌💨 الأتوبيس السريع طار بيك لـ ${destTile.name}!`);
          }
          if (landedTile.type === 'tax') {
            sound.playPay();
            triggerBanner('prison', '💸 ضرائب عشوائية!');
          }
          if (landedTile.type === 'rest') {
            sound.playPay();
            triggerBanner('prison', '🌳 نادي الحظ: رسوم 50 جنيه!');
          }
          if (landed.players[landed.currentPlayerIndex].inPrison) {
            sound.playPrison();
            triggerBanner('prison', '⛓️ أوباااا! على السجن يا بطل!');
          }
          return landed;
        }

        return { ...prev, players, logs };
      });
    }, 330);

    return () => window.clearTimeout(timer);
  }, [gameState]);

  const handleRollDice = () => {
    if (!gameState || rolling || gameState.phase !== 'ready_to_roll') return;

    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    const isDoubles = d1 === d2;
    const totalSteps = d1 + d2;

    setRolling(true);
    sound.playDice();

    setTimeout(() => {
      setRolling(false);
      stepsLeftRef.current = totalSteps;

      setGameState((prev) => {
        if (!prev) return prev;
        const players = prev.players.map((p) => ({ ...p }));
        const p = players[prev.currentPlayerIndex];
        let logs = addLog(
          prev.logs,
          `${p.name} رمى النرد: ${d1} + ${d2} = ${totalSteps}${isDoubles ? ' (دوبل!)' : ''}`,
          'info'
        );

        if (p.inPrison) {
          if (isDoubles) {
            p.inPrison = false;
            p.prisonTurns = 0;
            logs = addLog(logs, `${p.name} جاب دوبل وخرج من السجن!`, 'success');
            sound.playCash();
          } else {
            p.prisonTurns += 1;
            if (p.prisonTurns >= 3) {
              p.inPrison = false;
              p.prisonTurns = 0;
              logs = addLog(logs, `${p.name} خلص دورين في السجن وخرج أوتوماتيك!`, 'info');
            } else {
              stepsLeftRef.current = 0;
              sound.playPrison();
              return {
                ...prev,
                players,
                dice: [d1, d2],
                phase: 'turn_end',
                logs: addLog(logs, `${p.name} لسه في السجن (تخطي ${p.prisonTurns}/2).`, 'danger'),
              };
            }
          }
        }

        const newDoubles = isDoubles ? prev.doublesCount + 1 : 0;
        if (newDoubles >= 3) {
          stepsLeftRef.current = 0;
          p.position = PRISON_TILE_ID;
          p.inPrison = true;
          p.prisonTurns = 0;
          sound.playPrison();
          triggerBanner('prison', '⛓️ أوباااا! 3 دوبل ورا بعض — على السجن!');
          return {
            ...prev,
            players,
            dice: [d1, d2],
            doublesCount: 0,
            phase: 'turn_end',
            logs: addLog(logs, `${p.name} جاب 3 دوبل ورا بعض — دخل السجن!`, 'danger'),
          };
        }

        return {
          ...prev,
          players,
          dice: [d1, d2],
          doublesCount: newDoubles,
          phase: 'moving',
          logs,
        };
      });
    }, 450);
  };

  if (!gameState) {
    return (
      <SetupScreen
        hasSavedGame={hasSavedGame}
        onResumeSaved={handleResumeSaved}
        onStartNew={handleStartNew}
      />
    );
  }

  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const currentTile = BOARD_TILES[currentPlayer.position];
  const winner = gameState.winnerId
    ? gameState.players.find((p) => p.id === gameState.winnerId)
    : null;

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        position: 'relative',
        overflow: 'hidden',
        padding: '10px 142px 10px 10px',
        background: 'radial-gradient(circle at 50% 35%, #1e293b 0%, #0f172a 100%)',
      }}
    >
      {/* Floating Right Edge: Players + Action Buttons all grouped together */}
      <div
        style={{
          position: 'fixed',
          top: 12,
          right: 12,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          zIndex: 30,
          alignItems: 'stretch',
          width: 122,
        }}
      >
        {/* Players Ribbons */}
        {gameState.players.map((p, idx) => {
          const isTurn = idx === gameState.currentPlayerIndex && !p.bankrupt;
          const delta = moneyDeltas[p.id];
          return (
            <div
              key={p.id}
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 6px',
                borderRadius: 14,
                background: isTurn ? '#ffffff' : 'rgba(255, 255, 255, 0.92)',
                border: isTurn ? `2.5px solid ${p.color}` : '1.5px solid rgba(15,23,42,0.2)',
                boxShadow: isTurn
                  ? `0 6px 16px rgba(0,0,0,0.4), 0 0 0 2px ${p.color}55`
                  : '0 3px 8px rgba(0,0,0,0.25)',
                opacity: p.bankrupt ? 0.45 : 1,
                transform: isTurn ? 'scale(1.04)' : 'scale(1)',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease',
              }}
            >
              {delta && (
                <span
                  key={delta.key}
                  className="money-delta-badge"
                  style={{
                    position: 'absolute',
                    left: -58,
                    top: '20%',
                    background: delta.amount > 0 ? '#16a34a' : '#dc2626',
                    color: '#ffffff',
                    fontSize: 11.5,
                    fontWeight: 900,
                    padding: '2px 7px',
                    borderRadius: 99,
                    border: '1.5px solid #ffffff',
                    boxShadow: '0 3px 8px rgba(0,0,0,0.35)',
                    whiteSpace: 'nowrap',
                    zIndex: 40,
                  }}
                >
                  {delta.amount > 0 ? `+${delta.amount}` : delta.amount} ج
                </span>
              )}
              <div
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: '50%',
                  background: p.color,
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 13,
                  border: '1.5px solid #fff',
                  flexShrink: 0,
                }}
              >
                {p.tokenIcon}
              </div>
              <div style={{ lineHeight: 1.15, overflow: 'hidden' }}>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 900,
                    color: '#0f172a',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {p.name} {p.inPrison ? '⛓️' : ''}
                </div>
                <div style={{ fontSize: 12.5, fontWeight: 800, color: '#16a34a' }}>
                  {p.money} ج
                </div>
              </div>
            </div>
          );
        })}

        {/* Divider */}
        <div style={{ height: 1, background: 'rgba(255,255,255,0.2)', margin: '2px 4px' }} />

        {/* Action Buttons right underneath the players */}
        {[
          { icon: '🏘️', label: 'أملاكي', onClick: () => setShowProperties(true) },
          { icon: '🤝', label: 'تبادل', onClick: () => setShowTrade(true) },
          { icon: '📜', label: 'السجل', onClick: () => setShowLogs(true) },
          { icon: muted ? '🔇' : '🔊', label: muted ? 'صامت' : 'الصوت', onClick: handleToggleMute },
          { icon: '🏠', label: 'القائمة', onClick: () => setGameState(null) },
        ].map((btn, i) => (
          <button
            key={i}
            type="button"
            onClick={btn.onClick}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 10px',
              borderRadius: 12,
              background: 'rgba(255, 255, 255, 0.95)',
              border: '1.5px solid #1e293b',
              boxShadow: '0 3px 10px rgba(0,0,0,0.3)',
              fontSize: 13,
              fontWeight: 800,
              fontFamily: 'inherit',
              color: '#0f172a',
              cursor: 'pointer',
            }}
          >
            <span style={{ fontSize: 15 }}>{btn.icon}</span>
            <span>{btn.label}</span>
          </button>
        ))}
      </div>

      {/* Full-Screen 3D Board */}
      <BoardView
        players={gameState.players}
        currentPlayer={currentPlayer}
        properties={gameState.properties}
        dice={gameState.dice}
        rolling={rolling}
        phase={gameState.phase}
        bailAmount={BAIL_AMOUNT}
        pendingDebt={gameState.pendingDebt}
        onTileClick={(tile) => setSelectedTile(tile)}
        onRollDice={handleRollDice}
        onEndTurn={() => {
          const next = advanceTurn(gameState);
          const nextPlayer = next.players[next.currentPlayerIndex];
          const samePlayer = next.currentPlayerIndex === gameState.currentPlayerIndex;
          if (next.seasonEvent && !gameState.seasonEvent) {
            triggerBanner('bus', next.seasonEvent.title);
          } else if (samePlayer) {
            triggerBanner('turn', `🎲 دوبل! العب تاني يا ${nextPlayer.name}`, nextPlayer.color);
          } else {
            triggerBanner('turn', `👤 دور ${nextPlayer.name} دلوقتي!`, nextPlayer.color);
          }
          setGameState(next);
        }}
        onPayBail={() => {
          sound.playPay();
          setGameState(payBail(gameState));
        }}
        onUseJailCard={() => {
          sound.playCash();
          setGameState(useJailCard(gameState));
        }}
        onResolveDebt={() => {
          sound.playPay();
          setGameState(resolvePendingDebt(gameState));
        }}
        onBankrupt={() => {
          sound.playPrison();
          setGameState(declareBankruptcy(gameState));
        }}
      />

      {gameState.seasonEvent && (
        <div
          style={{
            position: 'fixed',
            bottom: 12,
            right: 12,
            width: 122,
            background: '#fef08a',
            border: '2px solid #2c2419',
            borderRadius: 12,
            padding: '6px 8px',
            fontSize: 10.5,
            fontWeight: 800,
            textAlign: 'center',
            boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
            zIndex: 30,
          }}
        >
          <div>{gameState.seasonEvent.title}</div>
          <div style={{ fontSize: 9.5, color: '#475569' }}>
            باقي {gameState.seasonEvent.turnsLeft} أدوار
          </div>
        </div>
      )}

      {/* Modals */}
      {gameState.phase === 'awaiting_buy' && (
        <BuyPropertyModal
          tile={currentTile}
          player={currentPlayer}
          onBuy={() => {
            sound.playCash();
            setGameState(buyProperty(gameState));
          }}
          onSkip={() => setGameState(skipBuyProperty(gameState))}
        />
      )}

      {gameState.phase === 'awaiting_auction' && (
        <AuctionModal
          tile={currentTile}
          state={gameState}
          onWin={(winnerId, amount) => {
            sound.playCash();
            setGameState(winAuction(gameState, winnerId, amount));
          }}
          onCancel={() => setGameState(cancelAuction(gameState))}
        />
      )}

      {gameState.phase === 'awaiting_card' && gameState.activeCard && (
        <CardModal
          card={gameState.activeCard}
          onConfirm={() => {
            sound.playCard();
            setGameState(applyActiveCard(gameState));
          }}
        />
      )}

      {gameState.phase === 'awaiting_bus_choice' && (
        <ExpressBusModal
          player={currentPlayer}
          onSelect={(tileId) => {
            if (tileId !== null) sound.playPay();
            setGameState(useExpressBus(gameState, tileId));
          }}
        />
      )}

      {showProperties && (
        <PropertiesModal
          state={gameState}
          onBuild={(tid) => {
            sound.playCash();
            setGameState(buildHouse(gameState, tid));
          }}
          onSellHouse={(tid) => {
            sound.playCash();
            setGameState(sellHouse(gameState, tid));
          }}
          onMortgage={(tid) => {
            sound.playCash();
            setGameState(mortgageProperty(gameState, tid));
          }}
          onUnmortgage={(tid) => {
            sound.playPay();
            setGameState(unmortgageProperty(gameState, tid));
          }}
          onClose={() => setShowProperties(false)}
        />
      )}

      {showTrade && (
        <TradeModal
          state={gameState}
          onExecute={(offer) => {
            sound.playCash();
            setGameState(executeTrade(gameState, offer));
          }}
          onClose={() => setShowTrade(false)}
        />
      )}

      {showLogs && (
        <div
          onClick={() => setShowLogs(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 50,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#fbf6cf',
              border: '3px solid #2c2419',
              borderRadius: 16,
              padding: 16,
              maxWidth: 440,
              width: '100%',
              maxHeight: '75vh',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>📜 سجل الأحداث</h3>
              <button
                type="button"
                onClick={() => setShowLogs(false)}
                className="btn-tactile"
                style={{ padding: '4px 10px', background: '#e2e8f0', fontSize: 12 }}
              >
                إغلاق
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {gameState.logs.map((entry) => (
                <div
                  key={entry.id}
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    padding: '6px 8px',
                    borderRadius: 8,
                    background:
                      entry.type === 'danger'
                        ? '#fee2e2'
                        : entry.type === 'success'
                        ? '#dcfce7'
                        : entry.type === 'card'
                        ? '#fef9c3'
                        : '#fffdf5',
                    border: '1px solid rgba(44,36,25,0.15)',
                  }}
                >
                  {entry.text}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {selectedTile && (
        <TileInfoModal
          tile={selectedTile}
          state={gameState}
          onClose={() => setSelectedTile(null)}
        />
      )}

      {gameState.phase === 'game_over' && winner && (
        <WinnerModal
          winner={winner}
          state={gameState}
          onNewGame={() => {
            sound.playWin();
            localStorage.removeItem(SAVE_KEY);
            setHasSavedGame(false);
            setGameState(null);
          }}
        />
      )}

      {/* Animated Event Banner ("أوباااا" for Prison, Speed zoom for Express Bus) */}
      {bannerEvent && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            zIndex: 80,
          }}
        >
          <div
            className={bannerEvent.type === 'prison' ? 'anim-prison' : 'anim-speed'}
            style={{
              background:
                bannerEvent.type === 'prison'
                  ? 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)'
                  : bannerEvent.type === 'bus'
                  ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'
                  : bannerEvent.type === 'turn' && bannerEvent.color
                  ? bannerEvent.color
                  : 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
              color: '#ffffff',
              border: '3px solid #ffffff',
              borderRadius: 20,
              padding: '16px 32px',
              fontSize: 28,
              fontWeight: 900,
              boxShadow: '0 20px 50px rgba(0,0,0,0.55)',
              textShadow: '0 2px 4px rgba(0,0,0,0.4)',
            }}
          >
            {bannerEvent.text}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
