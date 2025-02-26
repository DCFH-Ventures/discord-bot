import { Client, Events, GatewayIntentBits } from 'discord.js';

import config from '@/config';

import { interactionHandlers, notifyChannels } from './handlers/tradeHandler';

let client: Client | null = null;

const init = async () => {
  try {
    client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMessageReactions,
        GatewayIntentBits.MessageContent,
      ],
    });

    client.once(Events.ClientReady, readyClient => {
      console.log(`Ready! Logged in as ${readyClient.user.tag}`);
    });

    client.on(Events.MessageCreate, async message => {
      if (message.author.bot) return;

      if (message.content === '!test') {
        const trade = {
          name: 'Bitcoin.',
          symbol: 'BTC',
          price: 124631.14,
        };
        notifyChannels({
          client: message.client,
          trade,
          channels: [message.channel.id],
        });
      }
    });

    interactionHandlers.forEach(handler => {
      client?.on(Events.InteractionCreate, handler);
    });

    // Log in to Discord with your client's token
    client.login(config.TOKEN);
  } catch (error) {
    console.error(error);
  }
};

export const discord = {
  init,
  client,
};
