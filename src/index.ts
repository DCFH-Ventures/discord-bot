import { discord } from './app';
import { telegramScraper } from './scrapers';
import { selfbot } from './selfbot';
import { aws, database, telethon } from './utils';

discord.init();
selfbot.init();

database.init();
aws.init();
aws.loop();
telethon.init().then(() => {
  telegramScraper.startPolling();
});
