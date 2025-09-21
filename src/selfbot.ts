import { Client, GuildChannel } from "discord.js-selfbot-v13";
import { database } from "./utils";
import { QueryTypes } from "sequelize";
import config from "./config";

const client = new Client();

const autoforwardChannelId = '1417954072857808896';

const init = () => {
  console.log("Selfbot initializing...");
  client.on('ready', () => {
    console.log(`Logged in as ${client.user?.tag}`);
  });
  client.on('message', async message => {
    const sequelize = database.sequelize();
    const channelId = message.channel.id;
    const res = await sequelize.query(
      `select * from discord.selfbot_channel where channel_id = :channelId`,
      {
        type: QueryTypes.SELECT,
        replacements: { channelId },
      }
    );
    if (res.length > 0) {
      message.forward(autoforwardChannelId);
      const channel = await client.channels.fetch(autoforwardChannelId);
      if (channel && channel.isText()) {
        await channel.send(`Server: ${message.guild?.name}\nChannel: ${(message.channel as unknown as GuildChannel).name}\nUser: ${message.author.tag}`);
      }
    }
  });
  client.login(config.DISCORD_SELFBOT_TOKEN);
}

export const selfbot = {
  init,
  client: () => client,
};
