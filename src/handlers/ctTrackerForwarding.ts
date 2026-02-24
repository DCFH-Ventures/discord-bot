import { Message, TextChannel } from 'discord.js';
import { QueryTypes } from 'sequelize';

import { discord } from '@/app';
import { Symbol, TradeNotification, TradeNotificationType } from '@/types';
import {
  database,
  detectCoin,
  getChannels,
  getSymbol,
  getSymbolPrice,
} from '@/utils';

import { notifyChannels } from './tradeHandler';

const ctTrackerChannelId = '1332767183029141554';

const handler = async (message: Message) => {
  console.log('Received message in ctTrackerForwarding handler');
  const client = discord.client();
  const sequelize = database.sequelize();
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

  const title = message.embeds[0]?.title || '';
  const handle = title.split(' ')[0]?.replace('@', '').toLowerCase();
  if (!handle) {
    return;
  }
  const mappedHandleToCoin = await sequelize.query(
    `select * from twitter.twitter_handle_symbol
    inner join twitter.twitter_handle using (twitter_handle_id)
    inner join exchange_info.binance_exchange_info using (binance_exchange_info_id)
    where handle = :handle`,
    {
      type: QueryTypes.SELECT,
      replacements: {
        handle,
      },
    },
  );
  const handleNameQuery = await sequelize.query(
    `select name from twitter.twitter_handle_name
    inner join twitter.twitter_handle using (twitter_handle_id)
    where handle = :handle
    and guild_id = :guildId`,
    {
      type: QueryTypes.SELECT,
      replacements: {
        handle,
        guildId: '1343787173979099287',
      },
    },
  );
  const handleName =
    handleNameQuery.length > 0
      ? (handleNameQuery[0] as { name: string }).name
      : undefined;
  const mappedCoins: Symbol[] = mappedHandleToCoin.map((row: any) => ({
    symbol: row.symbol,
    baseAsset: row.base_asset,
    quoteAsset: row.quote_asset,
    name: row.name,
    blacklist: row.blacklist,
    guildId: row.guild_id,
  }));
  const coins = [
    ...(await detectCoin(message.embeds[0]?.description || '')),
    ...mappedCoins,
  ];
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
    handleName,
    guildIds: coins
      .map(coin => coin.guildId)
      .filter(guildId => !!guildId) as string[],
    type: TradeNotificationType.MULTI_TRADE_NOTIFICATION,
    received_at: new Date(),
  };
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
