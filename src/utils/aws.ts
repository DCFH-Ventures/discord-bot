import {
  DeleteMessageCommand,
  Message,
  ReceiveMessageCommand,
  SQSClient,
} from '@aws-sdk/client-sqs';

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

export const handleMessage = async (
  handler: (message: Message) => Promise<void>,
) => {
  const res = await client.send(
    new ReceiveMessageCommand({
      QueueUrl: config.queueUrl,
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
      QueueUrl: config.queueUrl,
      ReceiptHandle: res.Messages?.[0].ReceiptHandle,
    }),
  );
};

const loop = async () => {
  while (true) {
    await handleMessage(async (message: Message) => {
      const body = JSON.parse(message.Body || '');
      console.log(body, new Date().toISOString());
    });
    await sleep(100);
  }
};

export const aws = { init, loop };
