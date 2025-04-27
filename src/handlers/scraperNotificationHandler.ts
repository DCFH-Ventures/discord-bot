import { Message } from '@aws-sdk/client-sqs';

import { discord } from '@/app';
import {
  NotificationChannel,
  ScraperEvent,
  TradeNotification,
  TradeNotificationType,
} from '@/types';
import { database, getSymbol } from '@/utils';

import { notifyChannels } from './tradeHandler';

const parseMessage = (message: Message): ScraperEvent => {
  const body = JSON.parse(message.Body || '');
  return {
    source: body.source,
    asset: body.asset,
    assets: body.assets,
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
  const getSymbolPrice = async (asset: string) => {
    const res = await fetch(
      `https://fapi.binance.com/fapi/v2/ticker/price?symbol=${asset}`,
    );
    const json = await res.json();
    console.log(json);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return parseFloat((json as any).price);
  };
  if (scraperEvent.asset) {
    const [channels, price, symbol] = await Promise.all([
      getChannels(),
      getSymbolPrice(scraperEvent.asset),
      getSymbol(scraperEvent.asset),
    ]);
    if (!symbol) {
      console.error(`Symbol ${scraperEvent.asset} not found`);
      return;
    }
    const tradeNotification: TradeNotification = {
      asset: scraperEvent.asset,
      source: scraperEvent.source,
      current_price: price,
      message: scraperEvent.message,
      type: TradeNotificationType.SINGLE_TRADE_NOTIFICATION,
      received_at: scraperEvent.received_at,
    };

    notifyChannels({
      trade: tradeNotification,
      channels: channels,
      client,
    });
  } else if (scraperEvent.assets) {
    const getPrices = scraperEvent.assets.map(asset => getSymbolPrice(asset));
    const getSymbols = scraperEvent.assets.map(asset => getSymbol(asset));
    const [channels, prices, symbols] = await Promise.all([
      getChannels(),
      Promise.all(getPrices),
      Promise.all(getSymbols),
    ]);
    const tradeNotification: TradeNotification = {
      source: scraperEvent.source,
      message: scraperEvent.message,
      assets: scraperEvent.assets
        .map((asset, index) => ({
          asset,
          price: prices[index],
        }))
        .filter((asset, index) => !!asset.price && !!symbols[index]),
      type: TradeNotificationType.MULTI_TRADE_NOTIFICATION,
      received_at: scraperEvent.received_at,
    };
    notifyChannels({
      trade: tradeNotification,
      channels: channels,
      client,
    });
  }
};

export const ScraperHandler = {
  handler,
};
