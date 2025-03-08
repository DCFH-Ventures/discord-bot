import { Sequelize } from 'sequelize';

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
