import { Message, TextChannel } from 'discord.js';

import { discord } from '@/app';
import { TradeNotification, TradeNotificationType } from '@/types';
import { detectCoin, getChannels, getSymbol, getSymbolPrice } from '@/utils';

import { notifyChannels } from './tradeHandler';

const ctTrackerChannelId = '1332767183029141554';

const handler = async (message: Message) => {
  const client = discord.client();
  if (!client) {
    console.error('Discord client not initialized');
    return;
  }

  const messageChannel = message.channelId;
  if (messageChannel !== ctTrackerChannelId) {
    return;
  }

  const channel = (await discord
    .client()
    ?.channels.fetch('1393346698822160495')) as TextChannel;

  console.log('CT Tracker message received:', message.content);
  console.log('CT Tracker message embeds:', message.embeds);
  const coins = await detectCoin(message.embeds[0]?.description || '');
  console.log('Detected coins:', coins);
  if (coins.length === 0) {
    channel?.send({
      embeds: message.embeds,
      content: message.content,
    });
    return;
  }
  const getPrices = coins.map(coin => getSymbolPrice(coin.symbol));
  const getSymbols = coins.map(coin => getSymbol(coin.symbol));
  const [channels, prices, symbols] = await Promise.all([
    getChannels(),
    Promise.all(getPrices),
    Promise.all(getSymbols),
  ]);
  const tradeNotification: TradeNotification = {
    source: 'CT Tracker',
    message: '',
    assets: coins
      .map((asset, index) => ({
        asset: asset.symbol,
        price: prices[index],
      }))
      .filter((asset, index) => !!asset.price && !!symbols[index]),
    type: TradeNotificationType.MULTI_TRADE_NOTIFICATION,
    received_at: new Date(),
  };
  console.log('CT Tracker trade notification:', tradeNotification);
  await notifyChannels({
    trade: tradeNotification,
    channels,
    client,
    skipEmbed: true,
    forwardedEmbeds: message.embeds,
  });
};

export const ctTracker = {
  handler,
};
