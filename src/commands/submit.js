import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } from 'discord.js';
import { getGuildConfig } from '../database.js';

export const data = new SlashCommandBuilder()
  .setName('submit')
  .setDescription('submit a resource for review')
  .addSubcommand(subcommand =>
    subcommand
      .setName('link')
      .setDescription('submit links')
      .addStringOption(option =>
        option.setName('title').setDescription('resource title').setRequired(true).setMaxLength(100)
      )
      .addStringOption(option =>
        option.setName('url').setDescription('link').setRequired(true)
      )
      .addStringOption(option =>
        option.setName('tag').setDescription('forum tag').setAutocomplete(true).setRequired(true)
      )
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('file')
      .setDescription('submit files')
      .addStringOption(option =>
        option.setName('title').setDescription('resource title').setRequired(true).setMaxLength(100)
      )
      .addAttachmentOption(option =>
        option.setName('file').setDescription('file').setRequired(true)
      )
      .addStringOption(option =>
        option.setName('tag').setDescription('forum tag').setAutocomplete(true).setRequired(true)
      )
      .addAttachmentOption(option =>
        option.setName('file2').setDescription('file 2')
      )
      .addAttachmentOption(option =>
        option.setName('file3').setDescription('file 3')
      )
      .addAttachmentOption(option =>
        option.setName('file4').setDescription('file 4')
      )
      .addAttachmentOption(option =>
        option.setName('file5').setDescription('file 5')
      )
  );

export async function execute(interaction) {
  const guildId = interaction.guildId;
  const config = await getGuildConfig(guildId);

  if (!config || !config.reviewChannelId || !config.publicChannelId) {
    await interaction.reply({
      content: 'Oasis is not configured. ask an admin to run `/configure`.',
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const subcommand = interaction.options.getSubcommand();
  const title = interaction.options.getString('title');

  if (subcommand === 'link') {
    let url = interaction.options.getString('url').trim();

    const urlRegex = /^(https?:\/\/)?([\da-z\.-]+)\.([a-z\.]{2,6})([\/\w \.\-\?\&\=\#\%\+\:\@\~]*)\/?$/i;
    if (!urlRegex.test(url)) {
      await interaction.reply({ 
        content: 'enter a valid link, e.g. https://example.com.', 
        flags: MessageFlags.Ephemeral 
      });
      return;
    }

    if (!/^https?:\/\//i.test(url)) {
      url = 'https://' + url;
    }

    const tagId = interaction.options.getString('tag') || 'none';

    const draftEmbed = new EmbedBuilder()
      .setTitle(`Draft: ${title}`)
      .setColor('#ffffff')
      .setDescription('add a description / markdown supported')
      .addFields({ name: 'URL', value: url });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`write-desc:link:${tagId}`)
        .setLabel('Add Description')
        .setStyle(ButtonStyle.Primary)
    );

    await interaction.reply({ embeds: [draftEmbed], components: [row], flags: MessageFlags.Ephemeral });
  } else if (subcommand === 'file') {
    const files = [];
    const firstFile = interaction.options.getAttachment('file');
    if (firstFile) files.push(firstFile);

    for (let i = 2; i <= 5; i++) {
      const file = interaction.options.getAttachment(`file${i}`);
      if (file) files.push(file);
    }

    const tagId = interaction.options.getString('tag') || 'none';

    const draftEmbed = new EmbedBuilder()
      .setTitle(`Draft: ${title}`)
      .setColor('#ffffff')
      .setDescription('add a description / markdown supported');

    const fields = [];
    files.forEach((file, idx) => {
      fields.push(
        { name: `File ${idx + 1} Name`, value: file.name },
        { name: `File ${idx + 1} URL`, value: file.url },
        { name: `File ${idx + 1} Size`, value: file.size.toString() }
      );
    });
    draftEmbed.addFields(fields);

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`write-desc:file:${tagId}`)
        .setLabel('Add Description')
        .setStyle(ButtonStyle.Primary)
    );

    await interaction.reply({ 
      embeds: [draftEmbed], 
      components: [row], 
      flags: MessageFlags.Ephemeral 
    });
  }
}
