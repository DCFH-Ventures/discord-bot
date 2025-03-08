import { Message, OmitPartialGroupDMChannel } from 'discord.js';

import { database } from '@/utils';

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

export const unregisterChannel = async (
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

export const commandHandlers = [registerChannel, unregisterChannel];
