import {
  DeleteMessageCommand,
  Message,
  ReceiveMessageCommand,
  SendMessageCommand,
  SQSClient,
} from '@aws-sdk/client-sqs';

import { ScraperHandler } from '@/handlers';

import config from '../config';
import { sleep } from './funcs';

let client: SQSClient;

const init = async () => {
  client = new SQSClient({
    credentials: {
      accessKeyId: config.aws.credentials.accessKeyId,
      secretAccessKey: config.aws.credentials.secretAccessKey,
    },
    region: config.region,
  });
};

const handleMessage = async (handler: (message: Message) => Promise<void>) => {
  const res = await client.send(
    new ReceiveMessageCommand({
      QueueUrl: config.queueUrlScraper,
      MaxNumberOfMessages: 1,
    }),
  );
  if (!res.Messages?.length) {
    await sleep(100);
    return;
  }
  await handler(res.Messages[0]);
  await client.send(
    new DeleteMessageCommand({
      QueueUrl: config.queueUrlScraper,
      ReceiptHandle: res.Messages?.[0].ReceiptHandle,
    }),
  );
};

const postMessage = async (message: string) => {
  await client.send(
    new SendMessageCommand({
      QueueUrl: config.queueUrlBinanceServer,
      MessageBody: message,
    }),
  );
};

const loop = async () => {
  while (true) {
    await handleMessage(ScraperHandler.handler);
    await sleep(100);
  }
};

export const aws = { init, loop, postMessage };
