import { discord } from './app';
import { selfbot } from './selfbot';
import { aws, database } from './utils';

discord.init();
selfbot.init();

database.init();
aws.init();
aws.loop();
