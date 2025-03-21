import { Message } from '@aws-sdk/client-sqs';

import { discord } from '@/app';
import { NotificationChannel, ScraperEvent, TradeNotification } from '@/types';
import { database } from '@/utils';

import { notifyChannels } from './tradeHandler';

const parseMessage = (message: Message): ScraperEvent => {
  const body = JSON.parse(message.Body || '');
  return {
    source: body.source,
    asset: body.asset,
    message: body.message,
    received_at: new Date(body.received_at),
  };
};

const handler = async (message: Message) => {
  const client = discord.client();
  if (!client) {
    console.error('Discord client not initialized');
    return;
  }

  const getChannels = async () => {
    const sequelize = database.sequelize();
    const res = await sequelize.query(
      `select * from discord.notification_channel`,
    );
    const channels = res[0].map(r => (r as NotificationChannel).channel_id);
    return channels;
  };

  const scraperEvent = parseMessage(message);
  const getSymbolPrice = async () => {
    const res = await fetch(
      `https://api.binance.com/api/v3/ticker/price?symbol=${scraperEvent.asset}USDT`,
    );
    const json = await res.json();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return parseFloat((json as any).price);
  };
  const [channels, price] = await Promise.all([
    getChannels(),
    getSymbolPrice(),
  ]);
  const tradeNotification: TradeNotification = {
    asset: scraperEvent.asset,
    source: scraperEvent.source,
    current_price: price,
    message: scraperEvent.message,
    received_at: scraperEvent.received_at,
  };

  notifyChannels({
    trade: tradeNotification,
    channels: channels,
    client,
  });
};

export const ScraperHandler = {
  handler,
};
