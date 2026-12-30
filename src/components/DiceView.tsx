import React from 'react';

interface DiceViewProps {
  dice: [number, number];
  rolling: boolean;
}

const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const SingleDie: React.FC<{ value: number; rolling: boolean }> = ({ value, rolling }) => {
  const pips = PIP_LAYOUTS[value] || PIP_LAYOUTS[1];

  return (
    <div
      className={rolling ? 'dice-rolling' : ''}
      style={{
        width: 44,
        height: 44,
        borderRadius: 12,
        background: 'linear-gradient(145deg, #ffffff 0%, #e7e2d3 100%)',
        border: '1.5px solid #262018',
        boxShadow:
          '0 4px 0 #9c927d, 0 7px 14px rgba(0, 0, 0, 0.28), inset 0 2px 2px rgba(255, 255, 255, 0.95)',
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gridTemplateRows: 'repeat(3, 1fr)',
        padding: 7,
        gap: 2,
      }}
    >
      {Array.from({ length: 9 }).map((_, i) => (
        <div
          key={i}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {pips.includes(i) && (
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: value === 1 ? '#e11d48' : '#0f172a',
              }}
            />
          )}
        </div>
      ))}
    </div>
  );
};

export const DiceView: React.FC<DiceViewProps> = ({ dice, rolling }) => {
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center' }}>
      <SingleDie value={dice[0]} rolling={rolling} />
      <SingleDie value={dice[1]} rolling={rolling} />
    </div>
  );
};
