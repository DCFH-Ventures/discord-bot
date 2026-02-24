export enum TradeNotificationType {
  SINGLE_TRADE_NOTIFICATION = 'SINGLE_TRADE_NOTIFICATION',
  MULTI_TRADE_NOTIFICATION = 'MULTI_TRADE_NOTIFICATION',
}

export type TradeNotification =
  | {
      asset: string;
      source: string;
      current_price: number;
      message: string;
      guildIds?: string[];
      type: TradeNotificationType.SINGLE_TRADE_NOTIFICATION;
      handleName?: string;
      received_at: Date;
    }
  | {
      source: string;
      message: string;
      assets: {
        asset: string;
        price: number;
      }[];
      handleName?: string;
      guildIds?: string[];
      type: TradeNotificationType.MULTI_TRADE_NOTIFICATION;
      received_at: Date;
    };

export type TradeEvent = {
  asset: string;
  direction: 'LONG' | 'SHORT';
  amount_usd: number;
  leverage: number;
  transaction_time: Date;
};

export type TradeAmount = {
  symbol: string;
  amount: number;
  created_at: Date;
  updated_at: Date;
};

export type Symbol = {
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  name: string;
  guildId?: string;
  blacklist: {
    symbol: boolean;
    baseAsset: boolean;
    quoteAsset: boolean;
    name: boolean;
  };
};
