import { QueryTypes } from 'sequelize';
import { NewMessageEvent } from 'telegram/events';

import { discord } from '@/app';
import { notifyChannels } from '@/handlers';
import { TradeNotification, TradeNotificationType } from '@/types';
import {
  database,
  detectCoin,
  getSymbol,
  getSymbolPrice,
  telethon,
} from '@/utils';

const handler = async (event: NewMessageEvent, telegramUrl: string) => {
  const sequelize = database.sequelize();
  const client = discord.client();
  if (!client) {
    console.error('Discord client not initialized');
    return;
  }
  console.log('Received a new message:', event.message);
  const messageBody = event.message.message || '';
  const channels = await sequelize.query(
    `select * from handler.telegram_handler where telegram_url = :telegramUrl`,
    {
      type: QueryTypes.SELECT,
      replacements: {
        telegramUrl,
      },
    },
  );
  const coins = await detectCoin(messageBody);
  const getPrices = coins.map(coin => getSymbolPrice(coin.symbol));
  const getSymbols = coins.map(coin => getSymbol(coin.symbol));
  const [prices, symbols] = await Promise.all([
    Promise.all(getPrices),
    Promise.all(getSymbols),
  ]);
  const tradeNotification: TradeNotification = {
    source: telegramUrl,
    message: messageBody,
    assets: coins
      .map((coin, index) => ({
        asset: coin.symbol,
        price: prices[index],
      }))
      .filter((asset, index) => !!asset.price && !!symbols[index]),
    type: TradeNotificationType.MULTI_TRADE_NOTIFICATION,
    received_at: new Date(),
  };
  if (coins.length === 0) {
    console.log('No coins detected in message');
    return;
  }
  notifyChannels({
    trade: tradeNotification,
    channels: channels.map((c: any) => c.channel_id),
    client,
  });
};

const startPolling = async () => {
  const sequelize = database.sequelize();
  const telegramChannels = await sequelize.query(`
    select distinct on (telegram_url) * from handler.telegram_handler`);
  telegramChannels[0].forEach((channel: any) => {
    telethon.pollChannel(channel.telegram_url, (event: NewMessageEvent) =>
      handler(event, channel.telegram_url),
    );
    console.log(`Started polling Telegram channel: ${channel.telegram_url}`);
  });
};

export const telegramScraper = {
  startPolling,
};
