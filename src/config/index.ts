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
  queueUrl: process.env.AWS_QUEUE_URL || error(),
  database: {
    host: process.env.DB_HOST || error(),
    user: process.env.DB_USER || error(),
    password: process.env.DB_PASSWORD || error(),
    database: process.env.DB_NAME || error(),
  },
  TOKEN: process.env.BOT_TOKEN || error(),
};
