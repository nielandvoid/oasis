import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { listUserSubmissions } from '../database.js';
import { mySubmissionsView, notice } from '../ui.js';
import { bannerFile } from '../banner.js';

export const data = new SlashCommandBuilder()
  .setName('mysubmissions')
  .setDescription('view your submissions')
  .setContexts(0);

async function render(guild, userId, page) {
  return mySubmissionsView({
    serverName: guild.name,
    serverIcon: guild.iconURL({ extension: 'png', size: 256 }),
    rows: await listUserSubmissions(guild.id, userId),
    page
  });
}

export async function execute(interaction) {
  if (!interaction.guild) {
    await interaction.reply({ ...notice('server only.'), flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
    return;
  }
  const view = await render(interaction.guild, interaction.user.id, 0);
  await interaction.reply({ flags: view.flags, components: view.components, files: [bannerFile()] });
}

export async function paginate(interaction) {
  const view = await render(interaction.guild, interaction.user.id, Number(interaction.customId.split('|')[1]) || 0);
  await interaction.update({ components: view.components });
}
