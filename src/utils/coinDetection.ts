import { QueryTypes } from 'sequelize';

import { Symbol } from '@/types';

import { database } from './database';
import { toSnakeCase } from './funcs';

export const detectCoin = async (str: string) => {
  const values = str.match(/([A-Za-z])\w+/g);
  const sequelize = database.sequelize();
  const result = await sequelize.query(
    `
    select *
    from exchange_info.binance_exchange_info
      where 
        symbol = any(array[:values])
      or base_asset = any(array[:values])
      or quote_asset = any(array[:values])
      or name = any(array[:values])
    `,
    { replacements: { values }, type: QueryTypes.SELECT },
  );
  const symbols = result.map((item: any) => ({
    symbol: item.symbol,
    baseAsset: item.base_asset,
    quoteAsset: item.quote_asset,
    name: item.name,
    blacklist: {
      symbol: item.blacklist?.symbol || false,
      baseAsset: item.blacklist?.base_asset || false,
      quoteAsset: item.blacklist?.quote_asset || false,
      name: item.blacklist?.name || false,
    },
  })) as Array<Symbol>;
  return symbols.filter(
    symbol =>
      (
        Object.entries(symbol.blacklist) as Array<
          [keyof Symbol['blacklist'], boolean]
        >
      ).filter(([key, value]) => {
        return !value && values?.includes(symbol[key]);
      }).length > 0,
  );
};

export const getSymbolPrice = async (asset: string) => {
  const res = await fetch(
    `https://fapi.binance.com/fapi/v2/ticker/price?symbol=${asset}`,
  );
  const json = await res.json();
  return parseFloat((json as any).price);
};

export const addBlacklist = async ({
  symbol,
  blacklist,
}: {
  symbol: string;
  blacklist: {
    symbol?: boolean;
    baseAsset?: boolean;
    quoteAsset?: boolean;
    name?: boolean;
  };
}) => {
  const sequelize = database.sequelize();
  const existing = (await sequelize.query(
    `
    select *
    from exchange_info.binance_exchange_info
      where symbol = :symbol
    `,
    { replacements: { symbol }, type: QueryTypes.SELECT },
  )) as Array<any>;
  if (existing.length === 0) {
    throw new Error(`Symbol ${symbol} not found in exchange info.`);
  }
  const newBlacklist = {
    symbol: existing[0].blacklist?.symbol || false,
    baseAsset: existing[0].blacklist?.base_asset || false,
    quoteAsset: existing[0].blacklist?.quote_asset || false,
    name: existing[0].blacklist?.name || false,
    ...blacklist,
  };
  console.log(
    `Adding blacklist for symbol ${symbol}: ${JSON.stringify(toSnakeCase(newBlacklist))}`,
  );
  try {
    await sequelize.query(
      `
      update exchange_info.binance_exchange_info
        set blacklist = :blacklist
        where symbol = :symbol
      `,
      {
        replacements: {
          symbol,
          blacklist: JSON.stringify(toSnakeCase(newBlacklist)),
        },
        type: QueryTypes.UPDATE,
      },
    );
  } catch (error) {
    console.error(`Error updating blacklist for symbol ${symbol}:`, error);
    throw new Error(`Error updating blacklist: ${(error as Error).message}`);
  }
};
