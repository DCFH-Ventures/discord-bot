export type TradeNotification = {
  asset: string;
  source: string;
  current_price: number;
  message: string;
  received_at: Date;
};
