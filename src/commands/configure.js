import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType, MessageFlags } from 'discord.js';
import { setGuildConfig, getGuildConfig } from '../database.js';

export const data = new SlashCommandBuilder()
  .setName('configure')
  .setDescription('configure Oasis for this server')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand(subcommand =>
    subcommand
      .setName('review-channel')
      .setDescription('set the review channel')
      .addChannelOption(option =>
        option
          .setName('channel')
          .setDescription('review channel')
          .setRequired(true)
          .addChannelTypes(ChannelType.GuildText)
      )
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('public-channel')
      .setDescription('set the public channel or forum')
      .addChannelOption(option =>
        option
          .setName('channel')
          .setDescription('public channel or forum')
          .setRequired(true)
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildForum, ChannelType.GuildAnnouncement)
      )
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('view')
      .setDescription('view server settings')
  );

export async function execute(interaction) {
  const subcommand = interaction.options.getSubcommand();
  const guildId = interaction.guildId;

  if (subcommand === 'review-channel') {
    const channel = interaction.options.getChannel('channel');
    
    const success = await setGuildConfig(guildId, { reviewChannelId: channel.id });
    if (success) {
      await interaction.reply({
        content: `review channel: **${channel.name}**`,
        flags: MessageFlags.Ephemeral
      });
    } else {
      await interaction.reply({
        content: 'could not save settings. try again.',
        flags: MessageFlags.Ephemeral
      });
    }
  } else if (subcommand === 'public-channel') {
    const channel = interaction.options.getChannel('channel');
    
    const success = await setGuildConfig(guildId, { publicChannelId: channel.id });
    if (success) {
      await interaction.reply({
        content: `public channel: **${channel.name}**`,
        flags: MessageFlags.Ephemeral
      });
    } else {
      await interaction.reply({
        content: 'could not save settings. try again.',
        flags: MessageFlags.Ephemeral
      });
    }
  } else if (subcommand === 'view') {
    const config = await getGuildConfig(guildId);
    
    const embed = new EmbedBuilder()
      .setTitle('Server Settings')
      .setColor('#ffffff')
      .setDescription('server settings')
      .addFields(
        { 
          name: 'Review Channel', 
          value: config?.reviewChannelId ? `<#${config.reviewChannelId}>` : '❌ Not configured', 
          inline: true 
        },
        { 
          name: 'Public Channel', 
          value: config?.publicChannelId ? `<#${config.publicChannelId}>` : '❌ Not configured', 
          inline: true 
        }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  }
}
