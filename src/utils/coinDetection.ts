import { QueryTypes } from 'sequelize';

import { Symbol } from '@/types';

import { database } from './database';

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
  return result.map((item: any) => ({
    symbol: item.symbol,
    baseAsset: item.base_asset,
    quoteAsset: item.quote_asset,
    name: item.name,
    blacklist: item.blacklist,
  })) as Array<Symbol>;
};

export const getSymbolPrice = async (asset: string) => {
  const res = await fetch(
    `https://fapi.binance.com/fapi/v2/ticker/price?symbol=${asset}`,
  );
  const json = await res.json();
  return parseFloat((json as any).price);
};
