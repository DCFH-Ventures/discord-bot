import readline from 'readline';
import { TelegramClient } from 'telegram';
import { NewMessage, NewMessageEvent } from 'telegram/events';
import { StringSession } from 'telegram/sessions';

import config from '@/config';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

export let client: TelegramClient;

const init = async () => {
  console.log('Loading Telethon...');
  client = new TelegramClient(
    new StringSession(config.telegram.telethonStringSession),
    config.telegram.telethonApiId,
    config.telegram.telethonApiHash,
    {
      connectionRetries: 5,
    },
  );
  await client.start({
    phoneNumber: async () =>
      new Promise(resolve =>
        rl.question('Please enter your number: ', resolve),
      ),
    password: async () =>
      new Promise(resolve =>
        rl.question('Please enter your password: ', resolve),
      ),
    phoneCode: async () =>
      new Promise(resolve =>
        rl.question('Please enter the code you received: ', resolve),
      ),
    onError: err => console.log(err),
  });
  console.log('You should now be connected.');
  console.log(client.session.save());
};

const pollChannel = async (
  url: string,
  callback: (event: NewMessageEvent) => Promise<void>,
) => {
  if (!client) {
    throw new Error('Telethon client is not initialized');
  }
  const channel = await client.getEntity(url);
  client.addEventHandler(callback, new NewMessage({ chats: [channel.id] }));
};

export const telethon = { init, pollChannel };
