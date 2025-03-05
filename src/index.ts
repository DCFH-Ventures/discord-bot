import { discord } from './app';
import { aws } from './utils';

discord.init();

aws.init();
aws.loop();
