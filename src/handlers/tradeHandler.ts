import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonInteraction,
  ButtonStyle,
  Client,
  EmbedBuilder,
  EmbedType,
  Interaction,
  MessageFlags,
  ModalBuilder,
  ModalSubmitInteraction,
  TextChannel,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js';

import { TradeEvent, TradeNotification } from '@/types/trade';
import { aws } from '@/utils';

const activeTradeEvents = new Map<string, TradeNotification>();

const getValidMessageId = async (
  interaction: ButtonInteraction | ModalSubmitInteraction,
) => {
  if (!interaction.message) return;
  const message = await interaction.message.fetch();
  const trade = activeTradeEvents.get(message.id);
  if (!trade) {
    interaction.reply({
      content: 'Trade event not found',
      flags: MessageFlags.Ephemeral,
    });
    return undefined;
  }
  return message.id;
};

const handleTradeInteraction = async (interaction: Interaction) => {
  if (!interaction.isButton()) return;
  const messageId = await getValidMessageId(interaction);
  if (!messageId) return;

  if (interaction.customId === 'long' || interaction.customId === 'short') {
    await postTrade({
      direction: interaction.customId.toUpperCase() as 'LONG' | 'SHORT',
      messageId,
      interaction,
    });
    activeTradeEvents.delete(messageId);
  } else if (interaction.customId === 'customAmount') {
    const modal = new ModalBuilder()
      .setCustomId('customAmountModal')
      .setTitle('Custom Trade');
    const amountInput = new TextInputBuilder()
      .setLabel('Amount')
      .setCustomId('customAmountInput')
      .setStyle(TextInputStyle.Short)
      .setPlaceholder('123.45')
      .setRequired(true);
    const actionRow = new ActionRowBuilder<TextInputBuilder>().addComponents(
      amountInput,
    );
    modal.addComponents(actionRow);

    await interaction.showModal(modal);
  } else if (interaction.customId === 'cancel') {
    activeTradeEvents.delete(messageId);
    interaction.reply({
      content: `Trade canceled`,
      flags: MessageFlags.Ephemeral,
    });
  }
};

const handleCustomAmountModal = async (interaction: Interaction) => {
  if (!interaction.isModalSubmit()) return;
  const messageId = await getValidMessageId(interaction);
  if (!messageId) return;

  if (interaction.customId === 'customAmountModal') {
    const amount = parseFloat(
      interaction.fields.getTextInputValue('customAmountInput'),
    );
    const direction = amount < 0 ? 'SHORT' : 'LONG';
    await postTrade({
      amount: Math.abs(amount),
      direction,
      messageId,
      interaction,
    });
    activeTradeEvents.delete(messageId);
  }
};

const buildTradeEmbed = (trade: TradeNotification) => {
  const embed = EmbedBuilder.from({
    title: `Asset: ${trade.asset}`,
    description: `Source: ${trade.source}`,
    type: EmbedType.Rich,
    fields: [
      {
        name: 'Price',
        value: `$${trade.current_price.toString()}`,
        inline: false,
      },
      {
        name: 'Message',
        value: trade.message,
        inline: false,
      },
      {
        name: 'Received At',
        value: trade.received_at.toISOString(),
        inline: false,
      },
    ],
  });
  const longButton = new ButtonBuilder()
    .setStyle(ButtonStyle.Success)
    .setLabel('Long')
    .setCustomId('long');
  const shortButton = new ButtonBuilder()
    .setStyle(ButtonStyle.Danger)
    .setLabel('Short')
    .setCustomId('short');
  const customAmountButton = new ButtonBuilder()
    .setStyle(ButtonStyle.Secondary)
    .setLabel('Custom Amount')
    .setCustomId('customAmount');
  const cancelButton = new ButtonBuilder()
    .setStyle(ButtonStyle.Secondary)
    .setLabel('Cancel')
    .setCustomId('cancel');
  const actionRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    longButton,
    shortButton,
    customAmountButton,
    cancelButton,
  );
  return {
    embeds: [embed],
    components: [actionRow],
  };
};

const postTrade = async ({
  amount,
  direction,
  messageId,
  interaction,
}: {
  amount?: number;
  direction: 'LONG' | 'SHORT';
  messageId: string;
  interaction: ModalSubmitInteraction | ButtonInteraction;
}) => {
  const tradeEvent = activeTradeEvents.get(messageId);
  if (!tradeEvent) {
    interaction.reply({
      content: 'Trade event not found',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }
  const trade: TradeEvent = {
    asset: tradeEvent.asset,
    direction,
    amount_usd: amount || 300,
    leverage: 3,
    transaction_time: new Date(),
  };
  await aws.postMessage(JSON.stringify(trade));
  await interaction.reply({
    content: `Placed ${trade.direction} trade for ${trade.asset} at $${trade.amount_usd} with ${trade.leverage}x leverage`,
    flags: MessageFlags.Ephemeral,
  });
};

export const notifyChannels = async ({
  client,
  trade,
  channels,
}: {
  client: Client;
  trade: TradeNotification;
  channels: string[];
}) => {
  for (const channelId of channels) {
    const channel = (await client.channels.fetch(
      channelId,
    )) as TextChannel | null;
    if (channel) {
      const tradeEmbed = buildTradeEmbed(trade);
      const message = await channel.send({
        embeds: tradeEmbed.embeds,
        components: tradeEmbed.components,
      });
      activeTradeEvents.set(message.id, trade);
      setTimeout(() => {
        activeTradeEvents.delete(channelId);
      }, 60000);
    }
  }
};

export const interactionHandlers = [
  handleTradeInteraction,
  handleCustomAmountModal,
];
