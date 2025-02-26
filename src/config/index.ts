const error = () => {
  throw new Error('Config not found');
};

export default {
  TOKEN: process.env.BOT_TOKEN || error(),
};
