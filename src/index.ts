import { discord } from './app';
import { aws, database } from './utils';

discord.init();

database.init();
aws.init();
aws.loop();
