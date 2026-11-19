import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { listResources, listBookmarks, addBookmark, removeBookmark, findResource } from '../database.js';
import { bookmarksView, notice } from '../ui.js';
import { bannerFile } from '../banner.js';

export const data = new SlashCommandBuilder()
  .setName('bookmark')
  .setDescription('manage bookmarks')
  .setContexts(0)
  .addSubcommand(sub => sub
    .setName('add')
    .setDescription('bookmark a resource')
    .addStringOption(option => option.setName('resource').setDescription('resource ID or title').setRequired(true).setAutocomplete(true)))
  .addSubcommand(sub => sub
    .setName('remove')
    .setDescription('remove a bookmark')
    .addStringOption(option => option.setName('resource').setDescription('resource ID or title').setRequired(true).setAutocomplete(true)))
  .addSubcommand(sub => sub
    .setName('list')
    .setDescription('view your bookmarks'));

export async function savedResources(guildId, userId) {
  const [resources, bookmarks] = await Promise.all([listResources(guildId), listBookmarks(guildId, userId)]);
  const byId = new Map(resources.map(r => [r._id, r]));
  return bookmarks.map(b => byId.get(b.resourceId)).filter(Boolean);
}

async function render(guild, userId, page) {
  return bookmarksView({
    serverName: guild.name,
    serverIcon: guild.iconURL({ extension: 'png', size: 256 }),
    resources: await savedResources(guild.id, userId),
    page
  });
}

const reply = (interaction, content) => interaction.reply({ ...notice(content), flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });

export async function execute(interaction) {
  if (!interaction.guild) {
    await reply(interaction, 'server only.');
    return;
  }
  const guildId = interaction.guild.id;
  const userId = interaction.user.id;
  const action = interaction.options.getSubcommand();

  if (action === 'list') {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const view = await render(interaction.guild, userId, 0);
    await interaction.editReply({ flags: MessageFlags.IsComponentsV2, components: view.components, files: [bannerFile()] });
    return;
  }

  const input = interaction.options.getString('resource', true);
  if (action === 'add') {
    const resource = await findResource(guildId, input);
    if (!resource) {
      await reply(interaction, 'resource not found. pick a suggestion or enter its ID.');
      return;
    }
    const result = await addBookmark(guildId, userId, resource._id);
    await reply(interaction, {
      added: `Bookmarked **${resource.title.replace(/[*_~`|]/g, '')}**. See your bookmarks with \`/bookmark list\`.`,
      exists: 'already bookmarked.',
      full: '100 bookmarks max. use `/bookmark remove`.',
      error: 'could not save bookmark. try again.'
    }[result]);
    return;
  }

  const removed = await removeBookmark(guildId, userId, (await findResource(guildId, input))?._id ?? input);
  await reply(interaction, removed ? 'bookmark removed.' : 'not bookmarked.');
}

export async function toggle(interaction) {
  const id = interaction.customId.slice('bookmark:'.length);
  const guildId = interaction.guildId;
  const resource = (await listResources(guildId)).find(r => r._id === id);
  if (!resource) {
    await reply(interaction, 'resource unavailable.');
    return;
  }
  const result = await addBookmark(guildId, interaction.user.id, id);
  if (result === 'exists') {
    await removeBookmark(guildId, interaction.user.id, id);
    await reply(interaction, 'bookmark removed.');
    return;
  }
  await reply(interaction, {
    added: 'Bookmarked. See your bookmarks with `/bookmark list`.',
    full: '100 bookmarks max. use `/bookmark remove`.',
    error: 'could not save bookmark. try again.'
  }[result]);
}

export async function paginate(interaction) {
  const view = await render(interaction.guild, interaction.user.id, Number(interaction.customId.split('|')[1]) || 0);
  await interaction.update({ components: view.components });
}
