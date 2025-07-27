export const sleep = (ms: number) => {
  const delay = (m: number) =>
    new Promise(resolve => {
      setTimeout(_ => resolve(_), m);
    });
  return delay(ms);
};

export const toSnakeCase = (obj: any): object => {
  if (Array.isArray(obj)) {
    return obj.map(item => toSnakeCase(item));
  } else if (typeof obj === 'object' && obj !== null) {
    return Object.entries(obj).reduce(
      (acc, [key, value]) => {
        const snakeKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
        acc[snakeKey] = toSnakeCase(value);
        return acc;
      },
      {} as Record<string, any>,
    );
  }
  return obj;
};

export const toCamelCase = (obj: any): object => {
  if (Array.isArray(obj)) {
    return obj.map(item => toCamelCase(item));
  } else if (typeof obj === 'object' && obj !== null) {
    return Object.entries(obj).reduce(
      (acc, [key, value]) => {
        const camelKey = key.replace(/_([a-z])/g, (_, letter) =>
          letter.toUpperCase(),
        );
        acc[camelKey] = toCamelCase(value);
        return acc;
      },
      {} as Record<string, any>,
    );
  }
  return obj;
};
