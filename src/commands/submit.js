import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { getGuildConfig, createDraft } from '../database.js';
import { draftView } from '../ui.js';
import { normalizeUrl } from '../links.js';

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
        option.setName('url').setDescription('link').setRequired(true).setMaxLength(2000)
      )
      .addStringOption(option =>
        option.setName('url2').setDescription('link 2').setMaxLength(2000)
      )
      .addStringOption(option =>
        option.setName('url3').setDescription('link 3').setMaxLength(2000)
      )
      .addStringOption(option =>
        option.setName('url4').setDescription('link 4').setMaxLength(2000)
      )
      .addStringOption(option =>
        option.setName('url5').setDescription('link 5').setMaxLength(2000)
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

async function reject(interaction, content) {
  await interaction.reply({ content, flags: MessageFlags.Ephemeral });
}

export async function execute(interaction) {
  const guildId = interaction.guildId;
  const config = await getGuildConfig(guildId);

  if (!config || !config.reviewChannelId || !config.publicChannelId) {
    await reject(interaction, 'Oasis is not configured. ask an admin to run `/configure`.');
    return;
  }

  const subcommand = interaction.options.getSubcommand();
  const title = interaction.options.getString('title');
  let draft;

  if (subcommand === 'link') {
    const urls = [];
    for (const name of ['url', 'url2', 'url3', 'url4', 'url5']) {
      const raw = interaction.options.getString(name);
      if (!raw) continue;
      const url = normalizeUrl(raw);
      if (!url) {
        await reject(interaction, `invalid link in \`${name}\`. example: https://example.com.`);
        return;
      }
      if (!urls.includes(url)) urls.push(url);
    }
    if (!urls.length) {
      await reject(interaction, 'enter a valid link, e.g. https://example.com.');
      return;
    }
    draft = { type: 'link', title, url: urls[0], urls };
  } else {
    const files = [];
    for (const name of ['file', 'file2', 'file3', 'file4', 'file5']) {
      const file = interaction.options.getAttachment(name);
      if (file) files.push({ name: file.name, url: file.url, size: file.size });
    }
    draft = { type: 'file', title, files };
  }

  const draftId = await createDraft({ guildId, userId: interaction.user.id, ...draft });
  if (!draftId) {
    await reject(interaction, 'could not save draft. try again.');
    return;
  }

  await interaction.reply(draftView({ draftId, ...draft }));
}
