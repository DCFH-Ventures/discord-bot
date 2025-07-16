import { QueryTypes, Sequelize } from 'sequelize';

import { NotificationChannel } from '@/types';

import config from '../config';

let sequelize: Sequelize;

export const init = async () => {
  sequelize = new Sequelize({
    dialect: 'postgres',
    host: config.database.host,
    username: config.database.user,
    password: config.database.password,
    database: config.database.database,
    dialectOptions: {
      ssl: {
        require: true,
        rejectUnauthorized: false,
      },
    },
    logging: false,
  });
};

export const query = async (sql: string) => {
  if (!sequelize) {
    throw new Error('Database not initialized');
  }

  return sequelize.query(sql);
};

export const getSymbol = async (asset: string) => {
  if (!sequelize) {
    throw new Error('Database not initialized');
  }
  const res = await sequelize.query(
    `select * from exchange_info.binance_exchange_info where symbol = :asset`,
    {
      type: QueryTypes.SELECT,
      replacements: {
        asset: asset.toUpperCase(),
      },
    },
  );
  return res[0];
};

export const getChannels = async () => {
  const sequelize = database.sequelize();
  const res = await sequelize.query(
    `select * from discord.notification_channel`,
  );
  const channels = res[0].map(r => (r as NotificationChannel).channel_id);
  return channels;
};

export const database = {
  init,
  query,
  sequelize: () => {
    if (!sequelize) {
      throw new Error('Database not initialized');
    }
    return sequelize;
  },
};
