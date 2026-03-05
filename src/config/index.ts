const error = () => {
  throw new Error('Config not found');
};

export default {
  aws: {
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID || error(),
      secretAccessKey: process.env.AWS_ACCESS_KEY_SECRET || error(),
    },
  },
  region: process.env.AWS_REGION || error(),
  queueUrlScraper: process.env.AWS_QUEUE_URL_SCRAPER || error(),
  queueUrlBinanceServer: process.env.AWS_QUEUE_URL_BINANCE_SERVER || error(),
  database: {
    host: process.env.DB_HOST || error(),
    user: process.env.DB_USER || error(),
    password: process.env.DB_PASSWORD || error(),
    database: process.env.DB_NAME || error(),
  },
  TOKEN: process.env.BOT_TOKEN || error(),
  DISCORD_SELFBOT_TOKEN: process.env.DISCORD_SELFBOT_TOKEN || error(),
  telegram: {
    telethonStringSession: process.env.TELETHON_STRING_SESSION || error(),
    telethonApiId: parseInt(process.env.TELETHON_API_ID || '', 10) || error(),
    telethonApiHash: process.env.TELETHON_API_HASH || error(),
  },
};
