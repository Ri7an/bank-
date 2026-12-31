export type TileType =
  | 'start'
  | 'property'
  | 'luck'
  | 'court'
  | 'tax'
  | 'station'
  | 'prison'
  | 'express_bus'
  | 'rest';

export type ColorGroup =
  | 'purple'
  | 'pink'
  | 'cyan'
  | 'lime'
  | 'slate'
  | 'green'
  | 'blue'
  | 'white'
  | 'orange'
  | 'red';

export interface TileData {
  id: number;
  name: string;
  type: TileType;
  price?: number;
  group?: ColorGroup;
  houseCost?: number;
  /** [baseRent, 1 house, 2 houses, 3 houses, 4 houses, hotel] */
  rents?: [number, number, number, number, number, number];
  /** Grid position (row 0..8, col 0..10) on the 11x9 board */
  row: number;
  col: number;
  side: 'bottom' | 'left' | 'top' | 'right' | 'corner';
}

export interface PropertyState {
  ownerId: string | null;
  houses: number; // 0..4, 5 = hotel
  mortgaged: boolean;
  landedCount: number;
  earnedMoney: number;
}

export interface Player {
  id: string;
  name: string;
  color: string;
  tokenIcon: string;
  money: number;
  position: number;
  inPrison: boolean;
  prisonTurns: number;
  getOutOfJailCards: number;
  bankrupt: boolean;
  laps: number;
}

export type CardDeckType = 'luck' | 'court';

export type CardEffect =
  | { type: 'money'; amount: number }
  | { type: 'move_to'; tileId: number; collectStart?: boolean }
  | { type: 'move_relative'; steps: number }
  | { type: 'go_to_prison' }
  | { type: 'get_out_of_jail' }
  | { type: 'pay_per_house'; houseCost: number; hotelCost: number }
  | { type: 'collect_from_all'; amount: number }
  | { type: 'pay_to_all'; amount: number };

export interface GameCard {
  id: string;
  deck: CardDeckType;
  title: string;
  description: string;
  effect: CardEffect;
}

export type TurnPhase =
  | 'ready_to_roll'
  | 'moving'
  | 'awaiting_buy'
  | 'awaiting_auction'
  | 'awaiting_card'
  | 'awaiting_bus_choice'
  | 'awaiting_debt_resolution'
  | 'turn_end'
  | 'game_over';

export type SeasonEventType = 'tourism_boom' | 'half_build' | 'tax_free';

export interface SeasonEvent {
  type: SeasonEventType;
  title: string;
  turnsLeft: number;
}

export interface LogEntry {
  id: string;
  text: string;
  type: 'info' | 'money' | 'danger' | 'success' | 'card';
  timestamp: number;
}

export interface TradeOffer {
  fromPlayerId: string;
  toPlayerId: string;
  offerMoney: number;
  requestMoney: number;
  offerTileIds: number[];
  requestTileIds: number[];
}

export interface GameState {
  started: boolean;
  players: Player[];
  currentPlayerIndex: number;
  properties: Record<number, PropertyState>;
  dice: [number, number];
  doublesCount: number;
  phase: TurnPhase;
  activeCard: GameCard | null;
  pendingDebt: { amount: number; creditorId: string | null; reason: string } | null;
  logs: LogEntry[];
  winnerId: string | null;
  turnNumber: number;
  seasonEvent: SeasonEvent | null;
  clubPot: number;
}
