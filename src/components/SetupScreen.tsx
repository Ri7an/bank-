import React, { useState } from 'react';
import { TOKEN_PRESETS } from '../engine/gameLogic';

interface SetupScreenProps {
  hasSavedGame: boolean;
  onResumeSaved: () => void;
  onStartNew: (
    players: Array<{ name: string; color: string; tokenIcon: string }>,
    startingMoney: number,
    quickMode: boolean
  ) => void;
}

export const SetupScreen: React.FC<SetupScreenProps> = ({
  hasSavedGame,
  onResumeSaved,
  onStartNew,
}) => {
  const [playerCount, setPlayerCount] = useState(2);
  const [startingMoney, setStartingMoney] = useState(1500);
  const [quickMode, setQuickMode] = useState(false);
  const [names, setNames] = useState<string[]>([
    'محمد',
    'منار',
    'سارة',
    'كريم',
    'مريم',
    'يوسف',
  ]);

  const handleStart = () => {
    const configs = Array.from({ length: playerCount }).map((_, idx) => ({
      name: names[idx] || `لاعب ${idx + 1}`,
      color: TOKEN_PRESETS[idx].color,
      tokenIcon: TOKEN_PRESETS[idx].icon,
    }));
    onStartNew(configs, startingMoney, quickMode);
  };

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 740,
          background: 'linear-gradient(160deg, #fbf6cf 0%, #f1e47b 100%)',
          border: '4px solid #2c2419',
          borderRadius: 22,
          padding: '22px 26px',
          boxShadow: '0 20px 50px rgba(0,0,0,0.55)',
          maxHeight: '95vh',
          overflowY: 'auto',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <h1
            style={{
              margin: 0,
              fontSize: 38,
              fontWeight: 900,
              color: '#dc2626',
              textShadow: '2px 2px 0 #fff, 3px 3px 0 #2c2419',
            }}
          >
            بنك الحظ
          </h1>
          <p style={{ margin: '4px 0 0', fontWeight: 700, color: '#4a3d2a', fontSize: 14 }}>
            اللعبة العائلية الكلاسيكية — العبوا مع بعض على نفس التابلت
          </p>
        </div>

        {hasSavedGame && (
          <button
            type="button"
            onClick={onResumeSaved}
            className="btn-tactile"
            style={{
              width: '100%',
              padding: '12px 16px',
              background: '#16a34a',
              color: '#fff',
              fontSize: 16,
              marginBottom: 16,
            }}
          >
            ▶ استكمال الدور المحفوظ
          </button>
        )}

        {/* Player count & starting money */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 14,
            marginBottom: 16,
          }}
        >
          <div
            style={{
              background: 'rgba(255,255,255,0.6)',
              border: '2px solid #2c2419',
              borderRadius: 12,
              padding: 12,
            }}
          >
            <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 8 }}>عدد اللاعبين</div>
            <div style={{ display: 'flex', gap: 6 }}>
              {[2, 3, 4, 5, 6].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setPlayerCount(cnt)}
                  className="btn-tactile"
                  style={{
                    flex: 1,
                    padding: '6px 0',
                    background: playerCount === cnt ? '#dc2626' : '#fff',
                    color: playerCount === cnt ? '#fff' : '#1f1a14',
                    fontSize: 15,
                  }}
                >
                  {cnt}
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              background: 'rgba(255,255,255,0.6)',
              border: '2px solid #2c2419',
              borderRadius: 12,
              padding: 12,
            }}
          >
            <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 8 }}>رصيد البداية (جنيه)</div>
            <div style={{ display: 'flex', gap: 6 }}>
              {[1500, 3000, 5000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setStartingMoney(amt)}
                  className="btn-tactile"
                  style={{
                    flex: 1,
                    padding: '6px 0',
                    background: startingMoney === amt ? '#2563eb' : '#fff',
                    color: startingMoney === amt ? '#fff' : '#1f1a14',
                    fontSize: 14,
                  }}
                >
                  {amt}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Player names */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: 10,
            marginBottom: 18,
          }}
        >
          {Array.from({ length: playerCount }).map((_, idx) => {
            const preset = TOKEN_PRESETS[idx];
            return (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  background: '#fffdf5',
                  border: '2px solid #2c2419',
                  borderRadius: 12,
                  padding: '6px 10px',
                }}
              >
                <span
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: '50%',
                    background: preset.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 18,
                    border: '2px solid #2c2419',
                    flexShrink: 0,
                  }}
                >
                  {preset.icon}
                </span>
                <input
                  type="text"
                  value={names[idx]}
                  maxLength={14}
                  placeholder={`لاعب ${idx + 1}`}
                  onChange={(e) => {
                    const copy = [...names];
                    copy[idx] = e.target.value;
                    setNames(copy);
                  }}
                  style={{
                    flex: 1,
                    border: 'none',
                    outline: 'none',
                    background: 'transparent',
                    fontFamily: 'inherit',
                    fontWeight: 800,
                    fontSize: 15,
                    color: '#1f1a14',
                  }}
                />
              </div>
            );
          })}
        </div>

        {/* Quick Mode toggle */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: quickMode ? '#fef08a' : 'rgba(255,255,255,0.6)',
            border: '2px solid #2c2419',
            borderRadius: 12,
            padding: '8px 14px',
            marginBottom: 14,
            cursor: 'pointer',
          }}
          onClick={() => setQuickMode(!quickMode)}
        >
          <div>
            <div style={{ fontWeight: 900, fontSize: 14 }}>⚡ الوضع السريع (Quick Mode)</div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#4a3d2a' }}>
              توزيع أرضين عشوائيتين لكل لاعب من البداية لتسخين اللعب فوراً
            </div>
          </div>
          <input
            type="checkbox"
            checked={quickMode}
            onChange={(e) => setQuickMode(e.target.checked)}
            style={{ width: 20, height: 20, accentColor: '#dc2626' }}
          />
        </div>

        <button
          type="button"
          onClick={handleStart}
          className="btn-tactile"
          style={{
            width: '100%',
            padding: '13px 20px',
            background: '#dc2626',
            color: '#fff',
            fontSize: 18,
          }}
        >
          🎲 ابدأ اللعب الآن
        </button>
      </div>
    </div>
  );
};
