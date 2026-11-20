import { SlashCommandBuilder } from 'discord.js';
import { pingView } from '../ui.js';

export const data = new SlashCommandBuilder()
  .setName('ping')
  .setDescription('show gateway and API latency');

export async function execute(interaction) {
  const latency = Date.now() - interaction.createdTimestamp;
  const apiLatency = Math.round(interaction.client.ws.ping);

  await interaction.reply(pingView(latency, apiLatency));
}
