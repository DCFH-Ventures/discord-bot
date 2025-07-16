import { Client, Events, GatewayIntentBits } from 'discord.js';

import config from '@/config';
import { commandHandlers, ctTracker, interactionHandlers } from '@/handlers';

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

    interactionHandlers.forEach(handler => {
      client?.on(Events.InteractionCreate, handler);
    });

    commandHandlers.forEach(handler => {
      client?.on(Events.MessageCreate, handler);
    });

    client.on(Events.MessageCreate, ctTracker.handler);

    client.login(config.TOKEN);
  } catch (error) {
    console.error(error);
  }
};

export const discord = {
  init,
  client: () => client as Client | null,
};
