import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonInteraction,
  ButtonStyle,
  Client,
  Embed,
  EmbedBuilder,
  EmbedType,
  Interaction,
  MessageFlags,
  ModalSubmitInteraction,
  TextChannel,
} from 'discord.js';

import {
  TradeEvent,
  TradeNotification,
  TradeNotificationType,
} from '@/types/trade';
import { aws, getTradeAmount } from '@/utils';

const activeTradeEvents = new Map<string, TradeNotification>();

const getValidMessageId = async (
  interaction: ButtonInteraction | ModalSubmitInteraction,
) => {
  if (!interaction.message) return;
  const asset = interaction.customId.split('_')[1];
  const message = await interaction.message.fetch();
  const trade = activeTradeEvents.get(`${message.id}_${asset}`);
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

  if (
    interaction.customId.includes('long') ||
    interaction.customId.includes('short')
  ) {
    const asset = interaction.customId.split('_')[1];
    const amount = await getTradeAmount(asset);
    await postTrade({
      direction: interaction.customId.toUpperCase().split('_')[0] as
        | 'LONG'
        | 'SHORT',
      messageId,
      interaction,
      asset,
      amount,
    });
    activeTradeEvents.delete(`${messageId}_${asset}`);
  } else if (interaction.customId.includes('cancel')) {
    activeTradeEvents.delete(
      `${messageId}_${interaction.customId.split('_')[1]}`,
    );
    interaction.reply({
      content: `Trade canceled`,
      flags: MessageFlags.Ephemeral,
    });
  }
};

const buildTradeEmbed = ({
  trade,
  skipEmbed,
}: {
  trade: TradeNotification;
  skipEmbed: boolean;
}) => {
  if (trade.type === TradeNotificationType.SINGLE_TRADE_NOTIFICATION) {
    const embed = skipEmbed
      ? undefined
      : EmbedBuilder.from({
          title: `Source: ${trade.source}`,
          description: `Asset: ${trade.asset}`,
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
      .setCustomId(`long_${trade.asset}`);
    const shortButton = new ButtonBuilder()
      .setStyle(ButtonStyle.Danger)
      .setLabel('Short')
      .setCustomId(`short_${trade.asset}`);
    const cancelButton = new ButtonBuilder()
      .setStyle(ButtonStyle.Secondary)
      .setLabel('Cancel')
      .setCustomId(`cancel_${trade.asset}`);
    const actionRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
      longButton,
      shortButton,
      cancelButton,
    );
    return {
      embeds: embed ? [embed] : undefined,
      components: [actionRow],
      assets: [trade.asset],
    };
  } else {
    const embed = skipEmbed
      ? undefined
      : EmbedBuilder.from({
          title: `Source: ${trade.source}`,
          description: `Assets: ${trade.assets.map(a => a.asset).join(', ')}`,
          type: EmbedType.Rich,
          fields: [
            ...trade.assets.map(asset => ({
              name: `Asset: ${asset.asset}`,
              value: `$${asset.price.toString()}`,
              inline: false,
            })),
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
    const embeds = trade.assets.map(asset => {
      const label = new ButtonBuilder()
        .setStyle(ButtonStyle.Primary)
        .setLabel(asset.asset)
        .setCustomId(`asset_${asset.asset}`);
      const longButton = new ButtonBuilder()
        .setStyle(ButtonStyle.Success)
        .setLabel('Long')
        .setCustomId(`long_${asset.asset}`);
      const shortButton = new ButtonBuilder()
        .setStyle(ButtonStyle.Danger)
        .setLabel('Short')
        .setCustomId(`short_${asset.asset}`);
      const cancelButton = new ButtonBuilder()
        .setStyle(ButtonStyle.Secondary)
        .setLabel('Cancel')
        .setCustomId(`cancel_${asset.asset}`);
      const actionRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
        label,
        longButton,
        shortButton,
        cancelButton,
      );
      return actionRow;
    });
    return {
      embeds: embed ? [embed] : undefined,
      components: embeds,
      assets: trade.assets.map(asset => asset.asset),
    };
  }
};

const postTrade = async ({
  amount,
  direction,
  messageId,
  interaction,
  asset,
}: {
  amount?: number;
  direction: 'LONG' | 'SHORT';
  messageId: string;
  interaction: ModalSubmitInteraction | ButtonInteraction;
  asset: string;
}) => {
  const tradeEvent = activeTradeEvents.get(`${messageId}_${asset}`);
  if (!tradeEvent) {
    interaction.reply({
      content: 'Trade event not found',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }
  const trade: TradeEvent = {
    asset,
    direction,
    amount_usd: amount || 5000,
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
  skipEmbed = false,
  forwardedEmbeds,
}: {
  client: Client;
  trade: TradeNotification;
  channels: string[];
  skipEmbed?: boolean;
  forwardedEmbeds?: Embed[];
}) => {
  console.log(trade);
  const guildIds = trade.guildIds || [];
  for (const channelId of channels) {
    const channel = (await client.channels.fetch(
      channelId,
    )) as TextChannel | null;
    if (
      channel &&
      (guildIds.length === 0 || guildIds.includes(channel.guildId))
    ) {
      const { embeds, components, assets } = buildTradeEmbed({
        trade,
        skipEmbed,
      });
      const combinedEmbeds = [...(forwardedEmbeds || []), ...(embeds || [])];
      const message = await channel.send({
        ...(combinedEmbeds
          ? {
              embeds: combinedEmbeds,
            }
          : {}),
        components: components,
        content:
          (trade.handleName ? `Handle Name: ${trade.handleName}\n` : '') +
          `Received at: <t:${Math.floor(new Date().getTime() / 1000)}:f>`,
      });
      assets.forEach(asset => {
        activeTradeEvents.set(`${message.id}_${asset}`, {
          ...trade,
        });
      });
      setTimeout(() => {
        assets.forEach(asset => {
          activeTradeEvents.delete(`${message.id}_${asset}`);
        });
      }, 60000);
    }
  }
};

export const interactionHandlers = [
  handleTradeInteraction,
  // handleCustomAmountModal,
];
