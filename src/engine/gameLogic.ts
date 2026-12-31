import {
  BAIL_AMOUNT,
  BOARD_TILES,
  EXPRESS_BUS_FARE,
  getGroupTiles,
  PRISON_TILE_ID,
  START_SALARY,
  START_TILE_ID,
  TOTAL_TILES,
} from '../data/boardData';
import { COURT_CARDS, LUCK_CARDS } from '../data/cardsData';
import type {
  ColorGroup,
  GameCard,
  GameState,
  LogEntry,
  Player,
  PropertyState,
  SeasonEvent,
  TileData,
  TradeOffer,
} from '../types/game';

export const TOKEN_PRESETS = [
  { color: '#dc2626', icon: '🚗', label: 'سيارة حمراء' },
  { color: '#2563eb', icon: '🎩', label: 'قبعة زرقاء' },
  { color: '#16a34a', icon: '🚢', label: 'سفينة خضراء' },
  { color: '#d97706', icon: '👑', label: 'تاج ذهبي' },
  { color: '#9333ea', icon: '✈️', label: 'طائرة بنفسجية' },
  { color: '#0d9488', icon: '🏛️', label: 'برج فيروزي' },
];

function makeLog(text: string, type: LogEntry['type'] = 'info'): LogEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    text,
    type,
    timestamp: Date.now(),
  };
}

export function addLog(logs: LogEntry[], text: string, type: LogEntry['type'] = 'info'): LogEntry[] {
  return [makeLog(text, type), ...logs].slice(0, 60);
}

export function createInitialState(
  playerConfigs: Array<{ name: string; color: string; tokenIcon: string }>,
  startingMoney: number,
  quickMode = false
): GameState {
  const players: Player[] = playerConfigs.map((cfg, idx) => ({
    id: `p-${idx + 1}`,
    name: cfg.name.trim() || `لاعب ${idx + 1}`,
    color: cfg.color,
    tokenIcon: cfg.tokenIcon,
    money: startingMoney,
    position: START_TILE_ID,
    inPrison: false,
    prisonTurns: 0,
    getOutOfJailCards: 0,
    bankrupt: false,
    laps: 0,
  }));

  const properties: Record<number, PropertyState> = {};
  for (const tile of BOARD_TILES) {
    if (tile.type === 'property' || tile.type === 'station') {
      properties[tile.id] = {
        ownerId: null,
        houses: 0,
        mortgaged: false,
        landedCount: 0,
        earnedMoney: 0,
      };
    }
  }

  let initialLog = `بدأت اللعبة بمشاركة ${players.length} لاعبين! دور ${players[0].name}.`;
  if (quickMode) {
    const availableIds = BOARD_TILES.filter((t) => t.type === 'property').map((t) => t.id);
    for (let i = availableIds.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [availableIds[i], availableIds[j]] = [availableIds[j], availableIds[i]];
    }
    players.forEach((p) => {
      for (let k = 0; k < 2 && availableIds.length > 0; k++) {
        const tid = availableIds.pop()!;
        properties[tid].ownerId = p.id;
      }
    });
    initialLog = `⚡ بدأ الوضع السريع! كل لاعب استلم أرضين عشوائيتين. دور ${players[0].name}.`;
  }

  return {
    started: true,
    players,
    currentPlayerIndex: 0,
    properties,
    dice: [1, 1],
    doublesCount: 0,
    phase: 'ready_to_roll',
    activeCard: null,
    pendingDebt: null,
    logs: [makeLog(initialLog, 'success')],
    winnerId: null,
    turnNumber: 1,
    seasonEvent: null,
    clubPot: 0,
  };
}

export function ownsFullGroup(
  properties: Record<number, PropertyState>,
  playerId: string,
  group?: ColorGroup
): boolean {
  if (!group) return false;
  const groupTiles = getGroupTiles(group);
  return groupTiles.every((t) => properties[t.id]?.ownerId === playerId);
}

export function calculateRent(
  tile: TileData,
  properties: Record<number, PropertyState>,
  seasonEvent?: SeasonEvent | null
): number {
  const prop = properties[tile.id];
  if (!prop || !prop.ownerId || prop.mortgaged || !tile.rents) return 0;

  let rent = 0;
  if (tile.type === 'station') {
    rent = tile.rents[0];
  } else if (prop.houses === 0 && tile.group && ownsFullGroup(properties, prop.ownerId, tile.group)) {
    rent = tile.rents[0] * 2;
  } else {
    rent = tile.rents[Math.min(prop.houses, 5)];
  }

  if (seasonEvent?.type === 'tourism_boom' && (tile.id === 21 || tile.id === 27)) {
    rent *= 2;
  }
  return rent;
}

export function drawRandomCard(deck: 'luck' | 'court'): GameCard {
  const list = deck === 'luck' ? LUCK_CARDS : COURT_CARDS;
  return list[Math.floor(Math.random() * list.length)];
}

export function getMaxLiquidationValue(state: GameState, playerId: string): number {
  let extra = 0;
  for (const tile of BOARD_TILES) {
    const prop = state.properties[tile.id];
    if (!prop || prop.ownerId !== playerId) continue;
    if (prop.houses > 0 && tile.houseCost) {
      extra += prop.houses * Math.floor(tile.houseCost / 2);
    }
    if (!prop.mortgaged && tile.price) {
      extra += Math.floor(tile.price / 2);
    }
  }
  return extra;
}

export function chargePlayer(
  state: GameState,
  playerId: string,
  amount: number,
  creditorId: string | null,
  reason: string
): GameState {
  const players = state.players.map((p) => ({ ...p }));
  const payer = players.find((p) => p.id === playerId);
  if (!payer) return state;

  if (payer.money >= amount) {
    payer.money -= amount;
    if (creditorId) {
      const creditor = players.find((p) => p.id === creditorId);
      if (creditor) creditor.money += amount;
    }
    const nextState: GameState = {
      ...state,
      players,
      logs: addLog(state.logs, `${payer.name} دفع ${amount} جنيه (${reason}).`, 'money'),
    };
    if (payer.money === 0 && getMaxLiquidationValue(nextState, payer.id) === 0) {
      return declareBankruptcy({
        ...nextState,
        pendingDebt: { amount: 0, creditorId, reason },
      });
    }
    return nextState;
  }

  const maxPossible = payer.money + getMaxLiquidationValue(state, payer.id);
  const debtState: GameState = {
    ...state,
    players,
    phase: 'awaiting_debt_resolution',
    pendingDebt: { amount, creditorId, reason },
    logs: addLog(
      state.logs,
      `${payer.name} محتاج يوفّر ${amount} جنيه (${reason}) — رصيده الحالي ${payer.money} جنيه!`,
      'danger'
    ),
  };

  if (maxPossible < amount) {
    return declareBankruptcy({
      ...debtState,
      logs: addLog(
        debtState.logs,
        `${payer.name} حتى لو رهن وباع كل أملاكه مش هيكفي المبلغ — خسر أوتوماتيك!`,
        'danger'
      ),
    });
  }

  return debtState;
}

export function resolveLanding(state: GameState, tileId: number): GameState {
  const tile = BOARD_TILES[tileId];
  const players = state.players.map((p) => ({ ...p }));
  const current = players[state.currentPlayerIndex];
  let logs = state.logs;

  if (!tile || !current) return state;

  if (tile.type === 'start') {
    return {
      ...state,
      phase: 'turn_end',
      logs: addLog(logs, `${current.name} وقف على نقطة البداية.`, 'info'),
    };
  }

  if (tile.type === 'rest') {
    const pot = state.clubPot ?? 0;
    if (current.laps > 0 && current.laps % 3 === 0 && pot > 0) {
      current.money += pot;
      return {
        ...state,
        players,
        clubPot: 0,
        phase: 'turn_end',
        logs: addLog(
          logs,
          `🎉 ${current.name} (لفة ${current.laps}) كسب حصالة نادي الحظ كلها: +${pot} جنيه!`,
          'success'
        ),
      };
    }
    const nextState = chargePlayer(state, current.id, 50, null, 'رسوم دخول نادي الحظ');
    const updatedPot = pot + 50;
    if (nextState.phase === 'awaiting_debt_resolution') {
      return { ...nextState, clubPot: updatedPot };
    }
    return {
      ...nextState,
      clubPot: updatedPot,
      phase: 'turn_end',
    };
  }

  if (tile.type === 'prison') {
    current.inPrison = true;
    current.prisonTurns = 0;
    return {
      ...state,
      players,
      doublesCount: 0,
      phase: 'turn_end',
      logs: addLog(logs, `${current.name} دخل السجن!`, 'danger'),
    };
  }

  if (tile.type === 'express_bus') {
    const candidates = BOARD_TILES.filter((t) => t.type !== 'express_bus' && t.type !== 'prison');
    const dest = candidates[Math.floor(Math.random() * candidates.length)];
    const passedStart = dest.id < current.position;
    if (passedStart) {
      current.money += START_SALARY;
      logs = addLog(logs, `${current.name} عدى على البداية وقبض ${START_SALARY} جنيه!`, 'money');
    }
    current.position = dest.id;
    logs = addLog(
      logs,
      `🚌 الأتوبيس السريع طار بـ ${current.name} عشوائياً إلى ${dest.name}!`,
      'info'
    );
    return resolveLanding({ ...state, players, logs }, dest.id);
  }

  if (tile.type === 'tax') {
    if (state.seasonEvent?.type === 'tax_free') {
      return {
        ...state,
        phase: 'turn_end',
        logs: addLog(logs, `🎉 إعفاء ضريبي! ${current.name} مدفعش ضرائب!`, 'success'),
      };
    }
    const taxAmount = (Math.floor(Math.random() * 16) + 5) * 10; // 50..200 جنيه
    const nextState = chargePlayer(state, current.id, taxAmount, null, 'ضرائب');
    if (nextState.phase === 'awaiting_debt_resolution') {
      return nextState;
    }
    return {
      ...nextState,
      phase: 'turn_end',
    };
  }

  if (tile.type === 'luck' || tile.type === 'court') {
    const card = drawRandomCard(tile.type);
    return {
      ...state,
      activeCard: card,
      phase: 'awaiting_card',
      logs: addLog(logs, `${current.name} سحب كارت "${tile.name}".`, 'card'),
    };
  }

  if (tile.type === 'property' || tile.type === 'station') {
    const prevProp = state.properties[tile.id];
    const updatedProperties: Record<number, PropertyState> = {
      ...state.properties,
      [tile.id]: {
        ...prevProp,
        landedCount: (prevProp?.landedCount ?? 0) + 1,
      },
    };
    const prop = updatedProperties[tile.id];
    const stateWithLand = { ...state, properties: updatedProperties };

    if (!prop?.ownerId) {
      return {
        ...stateWithLand,
        phase: 'awaiting_buy',
      };
    }

    if (prop.ownerId === current.id) {
      return {
        ...stateWithLand,
        phase: 'turn_end',
        logs: addLog(logs, `${current.name} زار ملكيته في ${tile.name}.`, 'info'),
      };
    }

    if (prop.mortgaged) {
      return {
        ...stateWithLand,
        phase: 'turn_end',
        logs: addLog(logs, `${tile.name} مرهونة — مفيش إيجار.`, 'info'),
      };
    }

    const owner = players.find((p) => p.id === prop.ownerId);
    if (!owner || owner.bankrupt) {
      return { ...stateWithLand, phase: 'turn_end' };
    }

    const rent = calculateRent(tile, updatedProperties, state.seasonEvent);
    updatedProperties[tile.id] = {
      ...prop,
      earnedMoney: (prop.earnedMoney ?? 0) + rent,
    };
    const nextState = chargePlayer(
      { ...stateWithLand, properties: updatedProperties },
      current.id,
      rent,
      owner.id,
      `إيجار ${tile.name} لـ ${owner.name}`
    );
    if (nextState.phase === 'awaiting_debt_resolution') {
      return nextState;
    }
    return {
      ...nextState,
      phase: 'turn_end',
    };
  }

  return { ...state, phase: 'turn_end' };
}

export function buyProperty(state: GameState): GameState {
  const players = state.players.map((p) => ({ ...p }));
  const current = players[state.currentPlayerIndex];
  const tile = BOARD_TILES[current.position];

  if (!tile.price || current.money < tile.price) return state;

  current.money -= tile.price;
  const properties = {
    ...state.properties,
    [tile.id]: {
      ...state.properties[tile.id],
      ownerId: current.id,
    },
  };

  return {
    ...state,
    players,
    properties,
    phase: 'turn_end',
    logs: addLog(state.logs, `${current.name} اشترى ${tile.name} بمبلغ ${tile.price} جنيه!`, 'success'),
  };
}

export function skipBuyProperty(state: GameState): GameState {
  const current = state.players[state.currentPlayerIndex];
  const tile = BOARD_TILES[current.position];
  const activeCount = state.players.filter((p) => !p.bankrupt).length;
  if (activeCount >= 2) {
    return {
      ...state,
      phase: 'awaiting_auction',
      logs: addLog(state.logs, `${current.name} تجاهل ${tile.name} — بدأ المزاد العلني!`, 'info'),
    };
  }
  return {
    ...state,
    phase: 'turn_end',
    logs: addLog(state.logs, `${current.name} قرر ما يشتريش ${tile.name}.`, 'info'),
  };
}

export function winAuction(state: GameState, winnerId: string, bidAmount: number): GameState {
  const current = state.players[state.currentPlayerIndex];
  const tile = BOARD_TILES[current.position];
  const players = state.players.map((p) =>
    p.id === winnerId ? { ...p, money: p.money - bidAmount } : p
  );
  const winner = players.find((p) => p.id === winnerId);
  if (!winner || winner.money < 0) return state;

  const properties = {
    ...state.properties,
    [tile.id]: {
      ...state.properties[tile.id],
      ownerId: winnerId,
    },
  };

  return {
    ...state,
    players,
    properties,
    phase: 'turn_end',
    logs: addLog(
      state.logs,
      `🔨 مبروك! ${winner.name} كسب مزاد ${tile.name} بمبلغ ${bidAmount} جنيه!`,
      'success'
    ),
  };
}

export function cancelAuction(state: GameState): GameState {
  const current = state.players[state.currentPlayerIndex];
  const tile = BOARD_TILES[current.position];
  return {
    ...state,
    phase: 'turn_end',
    logs: addLog(state.logs, `محدش دخل مزاد ${tile.name} — فضلت ملك البنك.`, 'info'),
  };
}

export function applyActiveCard(state: GameState): GameState {
  const card = state.activeCard;
  if (!card) return state;

  const players = state.players.map((p) => ({ ...p }));
  const current = players[state.currentPlayerIndex];
  let nextState: GameState = { ...state, players, activeCard: null };

  const eff = card.effect;
  if (eff.type === 'money') {
    if (eff.amount >= 0) {
      current.money += eff.amount;
      nextState.logs = addLog(nextState.logs, `${current.name} كسب ${eff.amount} جنيه: ${card.title}`, 'success');
      nextState.phase = 'turn_end';
    } else {
      nextState = chargePlayer(nextState, current.id, Math.abs(eff.amount), null, card.title);
      if (nextState.phase !== 'awaiting_debt_resolution') {
        nextState.phase = 'turn_end';
      }
    }
    return nextState;
  }

  if (eff.type === 'get_out_of_jail') {
    current.getOutOfJailCards += 1;
    nextState.logs = addLog(nextState.logs, `${current.name} حصل على بطاقة خروج من السجن!`, 'success');
    nextState.phase = 'turn_end';
    return nextState;
  }

  if (eff.type === 'go_to_prison') {
    current.position = PRISON_TILE_ID;
    current.inPrison = true;
    current.prisonTurns = 0;
    nextState.doublesCount = 0;
    nextState.logs = addLog(nextState.logs, `${current.name} اتبعت على السجن!`, 'danger');
    nextState.phase = 'turn_end';
    return nextState;
  }

  if (eff.type === 'move_to') {
    const passedStart = eff.collectStart && eff.tileId < current.position;
    if (passedStart || (eff.collectStart && eff.tileId === START_TILE_ID)) {
      current.money += START_SALARY;
      nextState.logs = addLog(nextState.logs, `${current.name} قبض ${START_SALARY} جنيه مرور بالبداية!`, 'money');
    }
    current.position = eff.tileId;
    return resolveLanding({ ...nextState, players }, eff.tileId);
  }

  if (eff.type === 'move_relative') {
    const newPos = (current.position + eff.steps + TOTAL_TILES) % TOTAL_TILES;
    if (eff.steps > 0 && newPos < current.position) {
      current.money += START_SALARY;
      nextState.logs = addLog(nextState.logs, `${current.name} قبض ${START_SALARY} جنيه مرور بالبداية!`, 'money');
    }
    current.position = newPos;
    return resolveLanding({ ...nextState, players }, newPos);
  }

  if (eff.type === 'pay_per_house') {
    let total = 0;
    for (const prop of Object.values(state.properties)) {
      if (prop.ownerId === current.id) {
        if (prop.houses === 5) total += eff.hotelCost;
        else total += prop.houses * eff.houseCost;
      }
    }
    if (total === 0) {
      nextState.logs = addLog(nextState.logs, `${current.name} معندوش بيوت — دفع 0 جنيه.`, 'info');
      nextState.phase = 'turn_end';
      return nextState;
    }
    nextState = chargePlayer(nextState, current.id, total, null, card.title);
    if (nextState.phase !== 'awaiting_debt_resolution') {
      nextState.phase = 'turn_end';
    }
    return nextState;
  }

  if (eff.type === 'collect_from_all') {
    let collected = 0;
    for (const p of players) {
      if (p.id !== current.id && !p.bankrupt) {
        const paid = Math.min(p.money, eff.amount);
        p.money -= paid;
        collected += paid;
      }
    }
    current.money += collected;
    nextState.logs = addLog(nextState.logs, `${current.name} جمع ${collected} جنيه من اللاعبين!`, 'success');
    nextState.phase = 'turn_end';
    return nextState;
  }

  if (eff.type === 'pay_to_all') {
    const activeOthers = players.filter((p) => p.id !== current.id && !p.bankrupt);
    const total = activeOthers.length * eff.amount;
    if (current.money >= total) {
      current.money -= total;
      for (const p of activeOthers) p.money += eff.amount;
      nextState.logs = addLog(nextState.logs, `${current.name} دفع ${eff.amount} جنيه لكل لاعب.`, 'money');
      nextState.phase = 'turn_end';
      return nextState;
    }
    nextState = chargePlayer(nextState, current.id, total, null, card.title);
    if (nextState.phase !== 'awaiting_debt_resolution') {
      nextState.phase = 'turn_end';
    }
    return nextState;
  }

  return { ...nextState, phase: 'turn_end' };
}

export function useExpressBus(state: GameState, targetTileId: number | null): GameState {
  if (targetTileId === null) {
    const current = state.players[state.currentPlayerIndex];
    return {
      ...state,
      phase: 'turn_end',
      logs: addLog(state.logs, `${current.name} فضّل يكمّل دوره عادي من غير الأتوبيس.`, 'info'),
    };
  }

  const players = state.players.map((p) => ({ ...p }));
  const current = players[state.currentPlayerIndex];
  if (current.money < EXPRESS_BUS_FARE) return state;

  current.money -= EXPRESS_BUS_FARE;
  const passedStart = targetTileId < current.position;
  if (passedStart) {
    current.money += START_SALARY;
  }
  current.position = targetTileId;
  const dest = BOARD_TILES[targetTileId];
  const logs = addLog(
    state.logs,
    `${current.name} ركب الأتوبيس السريع بـ ${EXPRESS_BUS_FARE} جنيه إلى ${dest.name}!`,
    'info'
  );

  return resolveLanding({ ...state, players, logs }, targetTileId);
}

export function payBail(state: GameState): GameState {
  const players = state.players.map((p) => ({ ...p }));
  const current = players[state.currentPlayerIndex];
  if (!current.inPrison || current.money < BAIL_AMOUNT) return state;

  current.money -= BAIL_AMOUNT;
  current.inPrison = false;
  current.prisonTurns = 0;

  return {
    ...state,
    players,
    logs: addLog(state.logs, `${current.name} دفع كفالة ${BAIL_AMOUNT} جنيه وخرج من السجن!`, 'money'),
  };
}

export function useJailCard(state: GameState): GameState {
  const players = state.players.map((p) => ({ ...p }));
  const current = players[state.currentPlayerIndex];
  if (!current.inPrison || current.getOutOfJailCards <= 0) return state;

  current.getOutOfJailCards -= 1;
  current.inPrison = false;
  current.prisonTurns = 0;

  return {
    ...state,
    players,
    logs: addLog(state.logs, `${current.name} استخدم بطاقة العفو وخرج من السجن!`, 'success'),
  };
}

export function getEffectiveHouseCost(tile: TileData, seasonEvent?: SeasonEvent | null): number {
  const base = tile.houseCost ?? 0;
  return seasonEvent?.type === 'half_build' ? Math.floor(base / 2) : base;
}

export function canBuildHouse(state: GameState, playerId: string, tileId: number): boolean {
  const tile = BOARD_TILES[tileId];
  const prop = state.properties[tileId];
  const player = state.players.find((p) => p.id === playerId);
  if (!tile || tile.type !== 'property' || !tile.group || !tile.houseCost || !prop || !player) return false;
  if (prop.ownerId !== playerId || prop.mortgaged || prop.houses >= 5) return false;
  const cost = getEffectiveHouseCost(tile, state.seasonEvent);
  if (player.money < cost) return false;
  if (!ownsFullGroup(state.properties, playerId, tile.group)) return false;

  const groupTiles = getGroupTiles(tile.group);
  if (groupTiles.some((t) => state.properties[t.id]?.mortgaged)) return false;
  const minHouses = Math.min(...groupTiles.map((t) => state.properties[t.id]?.houses ?? 0));
  return prop.houses <= minHouses;
}

export function buildHouse(state: GameState, tileId: number): GameState {
  const current = state.players[state.currentPlayerIndex];
  if (!canBuildHouse(state, current.id, tileId)) return state;

  const tile = BOARD_TILES[tileId];
  const cost = getEffectiveHouseCost(tile, state.seasonEvent);
  const players = state.players.map((p) => (p.id === current.id ? { ...p, money: p.money - cost } : p));
  const newHouses = state.properties[tileId].houses + 1;
  const properties = {
    ...state.properties,
    [tileId]: { ...state.properties[tileId], houses: newHouses },
  };
  const label = newHouses === 5 ? 'فندق' : `بيت (${newHouses})`;

  return {
    ...state,
    players,
    properties,
    logs: addLog(state.logs, `${current.name} بنى ${label} في ${tile.name} بـ ${cost} جنيه.`, 'success'),
  };
}

export function sellHouse(state: GameState, tileId: number): GameState {
  const current = state.players[state.currentPlayerIndex];
  const tile = BOARD_TILES[tileId];
  const prop = state.properties[tileId];
  if (!tile?.houseCost || !prop || prop.ownerId !== current.id || prop.houses <= 0) return state;

  const refund = Math.floor(tile.houseCost / 2);
  const players = state.players.map((p) => (p.id === current.id ? { ...p, money: p.money + refund } : p));
  const properties = {
    ...state.properties,
    [tileId]: { ...prop, houses: prop.houses - 1 },
  };

  const next: GameState = {
    ...state,
    players,
    properties,
    logs: addLog(state.logs, `${current.name} باع بناء في ${tile.name} واسترد ${refund} جنيه.`, 'money'),
  };

  if (next.phase === 'awaiting_debt_resolution' && next.pendingDebt) {
    const updatedPlayer = next.players[next.currentPlayerIndex];
    if (updatedPlayer.money + getMaxLiquidationValue(next, updatedPlayer.id) < next.pendingDebt.amount) {
      return declareBankruptcy(next);
    }
  }

  return next;
}

export function mortgageProperty(state: GameState, tileId: number): GameState {
  const current = state.players[state.currentPlayerIndex];
  const tile = BOARD_TILES[tileId];
  const prop = state.properties[tileId];
  if (!tile?.price || !prop || prop.ownerId !== current.id || prop.mortgaged || prop.houses > 0) return state;

  const value = Math.floor(tile.price / 2);
  const players = state.players.map((p) => (p.id === current.id ? { ...p, money: p.money + value } : p));
  const properties = {
    ...state.properties,
    [tileId]: { ...prop, mortgaged: true },
  };

  const next: GameState = {
    ...state,
    players,
    properties,
    logs: addLog(state.logs, `${current.name} رهن ${tile.name} مقابل ${value} جنيه.`, 'money'),
  };

  if (next.phase === 'awaiting_debt_resolution' && next.pendingDebt) {
    const updatedPlayer = next.players[next.currentPlayerIndex];
    if (updatedPlayer.money + getMaxLiquidationValue(next, updatedPlayer.id) < next.pendingDebt.amount) {
      return declareBankruptcy(next);
    }
  }

  return next;
}

export function unmortgageProperty(state: GameState, tileId: number): GameState {
  const current = state.players[state.currentPlayerIndex];
  const tile = BOARD_TILES[tileId];
  const prop = state.properties[tileId];
  if (!tile?.price || !prop || prop.ownerId !== current.id || !prop.mortgaged) return state;

  const cost = Math.ceil(tile.price * 0.55);
  if (current.money < cost) return state;

  const players = state.players.map((p) => (p.id === current.id ? { ...p, money: p.money - cost } : p));
  const properties = {
    ...state.properties,
    [tileId]: { ...prop, mortgaged: false },
  };

  return {
    ...state,
    players,
    properties,
    logs: addLog(state.logs, `${current.name} فك رهن ${tile.name} بـ ${cost} جنيه.`, 'money'),
  };
}

export function resolvePendingDebt(state: GameState): GameState {
  if (!state.pendingDebt) return state;
  const current = state.players[state.currentPlayerIndex];
  if (current.money < state.pendingDebt.amount) return state;

  const players = state.players.map((p) => ({ ...p }));
  const payer = players[state.currentPlayerIndex];
  payer.money -= state.pendingDebt.amount;
  if (state.pendingDebt.creditorId) {
    const creditor = players.find((p) => p.id === state.pendingDebt!.creditorId);
    if (creditor) creditor.money += state.pendingDebt.amount;
  }

  return {
    ...state,
    players,
    pendingDebt: null,
    phase: 'turn_end',
    logs: addLog(state.logs, `${payer.name} سدد المبلغ المستحق (${state.pendingDebt.amount} جنيه).`, 'success'),
  };
}

export function declareBankruptcy(state: GameState): GameState {
  const players = state.players.map((p) => ({ ...p }));
  const loser = players[state.currentPlayerIndex];
  loser.bankrupt = true;
  const creditorId = state.pendingDebt?.creditorId ?? null;

  if (creditorId) {
    const creditor = players.find((p) => p.id === creditorId);
    if (creditor) creditor.money += Math.max(0, loser.money);
  }
  loser.money = 0;

  const properties: Record<number, PropertyState> = {};
  for (const [idStr, prop] of Object.entries(state.properties)) {
    const id = Number(idStr);
    if (prop.ownerId === loser.id) {
      properties[id] = creditorId
        ? { ...prop, ownerId: creditorId, houses: 0 }
        : { ownerId: null, houses: 0, mortgaged: false, landedCount: prop.landedCount, earnedMoney: prop.earnedMoney };
    } else {
      properties[id] = prop;
    }
  }

  const remaining = players.filter((p) => !p.bankrupt);
  const logs = addLog(state.logs, `${loser.name} أعلن إفلاسه وخرج من اللعبة!`, 'danger');

  if (remaining.length === 1) {
    return {
      ...state,
      players,
      properties,
      pendingDebt: null,
      phase: 'game_over',
      winnerId: remaining[0].id,
      logs: addLog(logs, `🏆 مبروك! ${remaining[0].name} فاز بلعبة بنك الحظ!`, 'success'),
    };
  }

  return advanceTurn({
    ...state,
    players,
    properties,
    pendingDebt: null,
    logs,
  });
}

export function executeTrade(state: GameState, offer: TradeOffer): GameState {
  const players = state.players.map((p) => ({ ...p }));
  const from = players.find((p) => p.id === offer.fromPlayerId);
  const to = players.find((p) => p.id === offer.toPlayerId);
  if (!from || !to) return state;
  if (from.money < offer.offerMoney || to.money < offer.requestMoney) return state;

  from.money = from.money - offer.offerMoney + offer.requestMoney;
  to.money = to.money - offer.requestMoney + offer.offerMoney;

  const properties = { ...state.properties };
  for (const tid of offer.offerTileIds) {
    if (properties[tid]?.ownerId === from.id) {
      properties[tid] = { ...properties[tid], ownerId: to.id };
    }
  }
  for (const tid of offer.requestTileIds) {
    if (properties[tid]?.ownerId === to.id) {
      properties[tid] = { ...properties[tid], ownerId: from.id };
    }
  }

  return {
    ...state,
    players,
    properties,
    logs: addLog(state.logs, `تمت صفقة تبادل بين ${from.name} و ${to.name}!`, 'success'),
  };
}

export function advanceTurn(state: GameState): GameState {
  const current = state.players[state.currentPlayerIndex];
  const isDoubles = state.dice[0] === state.dice[1];

  if (isDoubles && !current.inPrison && !current.bankrupt && state.doublesCount > 0 && state.doublesCount < 3) {
    return {
      ...state,
      phase: 'ready_to_roll',
      logs: addLog(state.logs, `دوبل! ${current.name} يرمي النرد تاني!`, 'info'),
    };
  }

  let nextIdx = (state.currentPlayerIndex + 1) % state.players.length;
  while (state.players[nextIdx].bankrupt) {
    nextIdx = (nextIdx + 1) % state.players.length;
  }

  const nextPlayer = state.players[nextIdx];
  const nextTurnNum = state.turnNumber + 1;
  let seasonEvent: SeasonEvent | null = state.seasonEvent
    ? state.seasonEvent.turnsLeft > 1
      ? { ...state.seasonEvent, turnsLeft: state.seasonEvent.turnsLeft - 1 }
      : null
    : null;
  let logs = addLog(state.logs, `دور ${nextPlayer.name}.`, 'info');

  if (!seasonEvent && nextTurnNum % 10 === 0) {
    const pool: SeasonEvent[] = [
      { type: 'tourism_boom', title: '🌴 موسم سياحي: إيجار الأقصر وأسوان الضعف!', turnsLeft: 3 },
      { type: 'half_build', title: '🏗️ تخفيضات المقاولات: بناء الجراجات بنص السعر!', turnsLeft: 3 },
      { type: 'tax_free', title: '🎉 إعفاء ضريبي مؤقت: مفيش ضرائب!', turnsLeft: 3 },
    ];
    seasonEvent = pool[Math.floor(Math.random() * pool.length)];
    logs = addLog(logs, `✨ حدث الموسم: ${seasonEvent.title}`, 'card');
  }

  return {
    ...state,
    currentPlayerIndex: nextIdx,
    doublesCount: 0,
    phase: 'ready_to_roll',
    turnNumber: nextTurnNum,
    seasonEvent,
    logs,
  };
}
