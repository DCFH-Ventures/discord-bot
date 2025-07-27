import { Message, OmitPartialGroupDMChannel } from 'discord.js';

import { Symbol, TradeNotificationType } from '@/types';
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
            asset: 'BTC',
            price: 100,
          },
          {
            asset: 'ETH',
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

export const commandHandlers = [
  registerChannel,
  unregisterChannel,
  testCommand,
  addBlacklistCommand,
  listBlacklistCommand,
  testDetectCoin,
];
