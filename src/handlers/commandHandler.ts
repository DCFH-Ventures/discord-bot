import { Message, OmitPartialGroupDMChannel } from 'discord.js';
import { QueryTypes } from 'sequelize';

import { Symbol, TradeAmount, TradeNotificationType } from '@/types';
import { addBlacklist, database, detectCoin, toCamelCase } from '@/utils';

import { notifyChannels } from './tradeHandler';

const registerChannel = async (
  message: OmitPartialGroupDMChannel<Message<boolean>>,
) => {
  if (message.author.bot) return;

  if (message.content === '!register' && message.guild) {
    const channel = message.channel;
    const sequelize = database.sequelize();
    const res = await sequelize.query(
      `select * from discord.notification_channel where channel_id = :channel_id and guild_id = :guild_id`,
      {
        replacements: {
          channel_id: channel.id,
          guild_id: message.guild.id,
        },
      },
    );
    if (res[0].length) {
      await message.reply('Channel already registered');
      return;
    }
    await sequelize.query(
      `insert into discord.notification_channel (channel_id, guild_id, created_by) values (:channel_id, :guild_id, :created_by) on conflict do nothing`,
      {
        replacements: {
          channel_id: channel.id,
          guild_id: message.guild.id,
          created_by: message.author.id,
        },
      },
    );
    await message.reply('Channel registered');
  }
};

const unregisterChannel = async (
  message: OmitPartialGroupDMChannel<Message<boolean>>,
) => {
  if (message.author.bot) return;

  if (message.content === '!unregister' && message.guild) {
    const channel = message.channel;
    const sequelize = database.sequelize();
    await sequelize.query(
      `delete from discord.notification_channel where channel_id = :channel_id and guild_id = :guild_id`,
      {
        replacements: {
          channel_id: channel.id,
          guild_id: message.guild.id,
        },
      },
    );
    await message.reply('Channel unregistered');
  }
};

const testCommand = async (
  message: OmitPartialGroupDMChannel<Message<boolean>>,
) => {
  if (message.author.bot) return;

  if (message.content === '!test2' && message.guild) {
    await notifyChannels({
      client: message.client,
      trade: {
        source: 'test',
        message: 'test',
        assets: [
          {
            asset: 'BTCUSDT',
            price: 100,
          },
          {
            asset: 'ETHUSDT',
            price: 200,
          },
        ],
        type: TradeNotificationType.MULTI_TRADE_NOTIFICATION,
        received_at: new Date(),
      },
      channels: [message.channel.id],
    });
  }
};

const addBlacklistCommand = async (
  message: OmitPartialGroupDMChannel<Message<boolean>>,
) => {
  if (message.author.bot) return;
  if (message.content === '!blacklist') return;
  if (message.content.startsWith('!blacklist')) {
    const args = message.content.split(' ').slice(1);
    if (args.length < 2) {
      await message.reply('Usage: !blacklist <symbol> <blacklistType>');
      return;
    }
    const symbol = args[0].toUpperCase();
    const blacklistType = args[1];
    if (
      !['symbol', 'baseAsset', 'quoteAsset', 'name'].includes(blacklistType)
    ) {
      await message.reply(
        'Invalid blacklist type. Valid types are: symbol, baseAsset, quoteAsset, name',
      );
      return;
    }
    const blacklist = {
      [blacklistType]: true,
    };
    try {
      await addBlacklist({ symbol, blacklist });
      await message.reply(`Blacklist updated for ${symbol}`);
    } catch (error) {
      await message.reply(
        `Error updating blacklist: ${(error as Error).message}`,
      );
    }
  }
};

const listBlacklistCommand = async (
  message: OmitPartialGroupDMChannel<Message<boolean>>,
) => {
  if (message.author.bot) return;
  if (message.content === '!blacklist') {
    const symbols = (
      await database.query(
        `select symbol, blacklist from exchange_info.binance_exchange_info`,
      )
    )[0].map(toCamelCase) as unknown[] as Array<Symbol>;
    const blacklistEntries = symbols.filter(symbol =>
      Object.values(symbol.blacklist).some(value => value),
    );
    await message.reply(
      `Blacklist entries:\n${
        blacklistEntries
          .map(symbol => {
            const blacklist = Object.entries(symbol.blacklist)
              // eslint-disable-next-line @typescript-eslint/no-unused-vars
              .filter(([_, value]) => value)
              .map(([key]) => key)
              .join(', ');
            return `${symbol.symbol}: ${blacklist}`;
          })
          .join('\n') || 'No blacklist entries found.'
      }`,
    );
  }
};

const testDetectCoin = async (
  message: OmitPartialGroupDMChannel<Message<boolean>>,
) => {
  if (message.author.bot) return;
  if (message.content.startsWith('!detectcoin')) {
    const coins = await detectCoin(message.content);
    if (coins.length === 0) {
      await message.reply('No coins detected');
    } else {
      await message.reply(
        `Detected coins: ${coins.map(c => c.symbol).join(', ')}`,
      );
    }
  }
};

const setTradeAmount = async (
  message: Message,
): Promise<string | undefined> => {
  if (message.author.bot) return;
  if (!message.content.startsWith('!settradeamount')) return;
  const args = message.content
    .split(' ')
    .slice(1)
    .filter(arg => arg.trim() !== '');
  const sequelize = database.sequelize();
  if (args.length < 2) {
    await message.reply('Usage: !settradeamount <asset> <amount | default>');
    return undefined;
  }
  const asset = args[0].toUpperCase();
  if (args[1] === 'default') {
    await sequelize.query(
      `delete from exchange_info.trade_amount where symbol = :asset`,
      {
        replacements: {
          asset,
        },
      },
    );
    await message.reply(`Trade amount for ${asset} reset to default`);
    return asset;
  }
  const amount = parseInt(args[1]);
  if (isNaN(amount) || amount <= 0) {
    await message.reply('Invalid amount. Please provide a positive number.');
    return undefined;
  }
  await sequelize.query(
    `insert into exchange_info.trade_amount (symbol, amount) 
     values (:asset, :amount) on conflict (symbol) do update 
     set amount = :amount, updated_at = now()`,
    {
      replacements: {
        asset,
        amount,
      },
    },
  );
  await message.reply(`Trade amount for ${asset} set to $${amount}`);
  return asset;
};

const getTradeAmounts = async (message: Message) => {
  if (message.author.bot) return;
  if (message.content === '!tradeamounts') {
    const sequelize = database.sequelize();
    const res = await sequelize.query(
      `select * from exchange_info.trade_amount order by symbol`,
      {
        type: QueryTypes.SELECT,
      },
    );
    const tradeAmounts = res.map(
      toCamelCase,
    ) as unknown[] as Array<TradeAmount>;
    if (tradeAmounts.length === 0) {
      await message.reply('No trade amounts set');
      return;
    }
    const response = tradeAmounts
      .map(ta => `${ta.symbol}: $${ta.amount}`)
      .join('\n');
    await message.reply(`Trade amounts:\n${response}`);
  }
};

const addTwitterHandleToCoin = async (
  message: OmitPartialGroupDMChannel<Message<boolean>>,
) => {
  if (message.author.bot) return;
  if (message.content.startsWith('!addtwitter')) {
    const args = message.content.split(' ').slice(1);
    if (args.length < 2) {
      await message.reply('Usage: !addtwitter <twitterHandle> <symbol>');
      return;
    }
    const twitterHandle = args[0].toLowerCase();
    const symbol = args[1].toUpperCase();
    const sequelize = database.sequelize();
    const transaction = await sequelize.transaction();
    try {
      const res = await sequelize.query(
        `insert into twitter.twitter_handle (handle)
        values (:handle) on conflict (handle) do update set handle = :handle
        returning twitter_handle_id`,
        {
          replacements: {
            handle: twitterHandle,
          },
          transaction,
        },
      );
      const twitterHandleId = (res[0][0] as { twitter_handle_id: number })
        ?.twitter_handle_id;
      await sequelize.query(
        `insert into twitter.twitter_handle_symbol (twitter_handle_id, binance_exchange_info_id, guild_id)
        values (:twitter_handle_id, (select binance_exchange_info_id from exchange_info.binance_exchange_info where symbol = :symbol), :guild_id)
        on conflict (twitter_handle_id, binance_exchange_info_id) do nothing`,
        {
          replacements: {
            symbol,
            twitter_handle_id: twitterHandleId,
            guild_id: message.guildId,
          },
          transaction,
        },
      );
      await transaction.commit();
      await message.reply(
        `Twitter handle for ${symbol} set to ${twitterHandle}`,
      );
    } catch (error) {
      console.error('Error adding Twitter handle:', error);
      await transaction.rollback();
      await message.reply(
        `Error adding Twitter handle: ${(error as Error).message}`,
      );
      return;
    }
  }
};

const removeTwitterHandleFromCoin = async (
  message: OmitPartialGroupDMChannel<Message<boolean>>,
) => {
  if (message.author.bot) return;
  if (message.content.startsWith('!removetwitter')) {
    const args = message.content.split(' ').slice(1);
    if (args.length < 2) {
      await message.reply('Usage: !removetwitter <twitterHandle> <symbol>');
      return;
    }
    const twitterHandle = args[0].toLowerCase();
    const symbol = args[1].toUpperCase();
    const sequelize = database.sequelize();
    const transaction = await sequelize.transaction();
    try {
      await sequelize.query(
        `delete from twitter.twitter_handle_symbol
         where twitter_handle_id = (select twitter_handle_id from twitter.twitter_handle where handle = :handle)
         and binance_exchange_info_id = (select binance_exchange_info_id from exchange_info.binance_exchange_info where symbol = :symbol)
         and guild_id = :guild_id`,
        {
          replacements: {
            handle: twitterHandle,
            symbol,
            guild_id: message.guildId,
          },
          transaction,
        },
      );
      await transaction.commit();
      await message.reply(
        `Twitter handle ${twitterHandle} removed from ${symbol}`,
      );
    } catch (error) {
      console.error('Error removing Twitter handle:', error);
      await transaction.rollback();
      await message.reply(
        `Error removing Twitter handle: ${(error as Error).message}`,
      );
      return;
    }
  }
};

export const registerSelfbotChannel = async (
  message: OmitPartialGroupDMChannel<Message<boolean>>,
) => {
  if (message.author.bot) return;

  if (message.content.startsWith('!registerSelfbotChannel')) {
    const args = message.content.split(' ').slice(1);
    if (args.length < 1) {
      await message.reply('Usage: !registerSelfbotChannel <channelId>');
      return;
    }
    const channelId = args[0];
    const sanitizedChannelId = parseInt(channelId, 10);
    if (isNaN(sanitizedChannelId)) {
      await message.reply('Invalid channel ID');
      return;
    }
    const sequelize = database.sequelize();
    const res = await sequelize.query(
      `select * from discord.selfbot_channel where channel_id = :channel_id`,
      {
        replacements: {
          channel_id: channelId,
        },
      },
    );
    if (res[0].length) {
      await message.reply('Channel already registered');
      return;
    }
    await sequelize.query(
      `insert into discord.selfbot_channel (channel_id, created_by) values (:channel_id, :created_by) on conflict do nothing`,
      {
        replacements: {
          channel_id: channelId,
          created_by: message.author.id,
        },
      },
    );
    await message.reply('Channel registered');
  }
};

export const registerTelegramChannel = async (
  message: OmitPartialGroupDMChannel<Message<boolean>>,
) => {
  if (message.author.bot) return;

  if (message.content.startsWith('!registerTelegramChannel')) {
    const args = message.content.split(' ').slice(1);
    if (args.length < 1) {
      await message.reply('Usage: !registerTelegramChannel <url>');
      return;
    }
    const url = args[0];
    const sanitizedUrl = url.trim().toLocaleLowerCase();
    if (!sanitizedUrl.startsWith('https://t.me/')) {
      await message.reply('Invalid Telegram channel URL');
      return;
    }
    // const channelId = message.channelId;
    const channelId = '1343992549496328203'; // Hardcoded for now
    const sequelize = database.sequelize();
    const res = await sequelize.query(
      `select * from handler.telegram_handler where telegram_url = :url and channel_id = :channel_id`,
      {
        replacements: {
          url: sanitizedUrl,
          channel_id: channelId,
        },
      },
    );
    if (res[0].length) {
      await message.reply('Telegram channel already registered');
      return;
    }
    await sequelize.query(
      `insert into handler.telegram_handler (telegram_url, channel_id, created_by) values (:url, :channel_id, :created_by) on conflict do nothing`,
      {
        replacements: {
          url: sanitizedUrl,
          channel_id: channelId,
          created_by: message.author.id,
        },
      },
    );
    await message.reply('Telegram channel registered');
  }
};

export const removeTelegramChannel = async (
  message: OmitPartialGroupDMChannel<Message<boolean>>,
) => {
  if (message.author.bot) return;

  if (message.content.startsWith('!removeTelegramChannel')) {
    const args = message.content.split(' ').slice(1);
    if (args.length < 1) {
      await message.reply('Usage: !removeTelegramChannel <url>');
      return;
    }
    const url = args[0];
    const sanitizedUrl = url.trim().toLocaleLowerCase();
    if (!sanitizedUrl.startsWith('https://t.me/')) {
      await message.reply('Invalid Telegram channel URL');
      return;
    }
    const channelId = message.channelId;
    const sequelize = database.sequelize();
    await sequelize.query(
      `delete from handler.telegram_handler where telegram_url = :url and channel_id = :channel_id`,
      {
        replacements: {
          url: sanitizedUrl,
          channel_id: channelId,
        },
      },
    );
    await message.reply('Telegram channel removed');
  }
};

export const listTelegramChannels = async (
  message: OmitPartialGroupDMChannel<Message<boolean>>,
) => {
  if (message.author.bot) return;

  if (message.content === '!listTelegramChannels') {
    const sequelize = database.sequelize();
    const res = await sequelize.query(
      `select * from handler.telegram_handler`,
      {
        type: QueryTypes.SELECT,
      },
    );
    if (res.length === 0) {
      await message.reply('No Telegram channels registered');
      return;
    }
    const channels = res.map((row: any) => row.telegram_url).join('\n');
    await message.reply(`Registered Telegram channels:\n${channels}`);
  }
};

export const addTwitterHandleName = async (
  message: OmitPartialGroupDMChannel<Message<boolean>>,
) => {
  if (message.author.bot) return;

  if (message.content.startsWith('!addHandleName')) {
    const args = message.content.split(' ').slice(1);
    if (args.length < 2) {
      await message.reply('Usage: !addHandleName <handle> <name>');
      return;
    }
    const handle = args[0].toLowerCase();
    const name = args.slice(1).join(' ');
    const sequelize = database.sequelize();
    const res = await sequelize.query(
      `select * from twitter.twitter_handle where handle = :handle`,
      {
        replacements: {
          handle,
        },
      },
    );
    if (res[0].length === 0) {
      await message.reply(
        `Handle ${handle} does not exist. Please add it first.`,
      );
      return;
    }
    const twitterHandleId = (res[0]?.[0] as { twitter_handle_id: number })
      ?.twitter_handle_id;
    const guildId = message.guild?.id;
    await sequelize.query(
      `insert into twitter.twitter_handle_name (twitter_handle_id, name, guild_id)
       values (:twitter_handle_id, :name, :guild_id) on conflict (twitter_handle_id, guild_id) do update set name = :name`,
      {
        replacements: {
          twitter_handle_id: twitterHandleId,
          name,
          guild_id: guildId,
        },
      },
    );
    await message.reply(`Handle ${handle} added with name "${name}"`);
  }
};

export const removeTwitterHandleName = async (
  message: OmitPartialGroupDMChannel<Message<boolean>>,
) => {
  if (message.author.bot) return;

  if (message.content.startsWith('!removeHandleName')) {
    const args = message.content.split(' ').slice(1);
    if (args.length < 1) {
      await message.reply('Usage: !removeHandleName <handle>');
      return;
    }
    const handle = args[0].toLowerCase();
    const sequelize = database.sequelize();
    const res = await sequelize.query(
      `select * from twitter.twitter_handle where handle = :handle`,
      {
        replacements: {
          handle,
        },
      },
    );
    if (res[0].length === 0) {
      await message.reply(`Handle ${handle} does not exist.`);
      return;
    }
    const twitterHandleId = (res[0]?.[0] as { twitter_handle_id: number })
      ?.twitter_handle_id;
    const guildId = message.guild?.id;
    await sequelize.query(
      `delete from twitter.twitter_handle_name where twitter_handle_id = :twitter_handle_id and guild_id = :guild_id`,
      {
        replacements: {
          twitter_handle_id: twitterHandleId,
          guild_id: guildId,
        },
      },
    );
    await message.reply(`Removed name for handle ${handle}`);
  }
};

export const commandHandlers = [
  registerChannel,
  unregisterChannel,
  testCommand,
  addBlacklistCommand,
  listBlacklistCommand,
  testDetectCoin,
  setTradeAmount,
  getTradeAmounts,
  addTwitterHandleToCoin,
  removeTwitterHandleFromCoin,
  registerSelfbotChannel,
  registerTelegramChannel,
  removeTelegramChannel,
  listTelegramChannels,
  addTwitterHandleName,
  removeTwitterHandleName,
];
