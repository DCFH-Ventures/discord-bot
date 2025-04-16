export type ScraperEvent = {
  source: string;
  asset?: string;
  assets?: string[];
  message: string;
  received_at: Date;
};
