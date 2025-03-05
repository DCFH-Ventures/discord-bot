export const sleep = (ms: number) => {
  const delay = (m: number) =>
    new Promise(resolve => {
      setTimeout(_ => resolve(_), m);
    });
  return delay(ms);
};
