export type TradeNotification = {
  asset: string;
  source: string;
  current_price: number;
  message: string;
  received_at: Date;
};

export type TradeEvent = {
  asset: string;
  direction: 'LONG' | 'SHORT';
  amount_usd: number;
  leverage: number;
  transaction_time: Date;
};
