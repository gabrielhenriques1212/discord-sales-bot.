// index.js
const {
  Client,
  GatewayIntentBits,
  Partials,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  EmbedBuilder,
  Events
} = require('discord.js');
require('dotenv').config();

// ======= CONFIG POR VARIÁVEIS DE AMBIENTE =======
// Crie um arquivo .env na raiz com:
// TOKEN=seu_token_aqui
// REPORT_CHANNEL_ID=123456789012345678
// SETUP_CHANNEL_ID=123456789012345678
const TOKEN = process.env.TOKEN;
const REPORT_CHANNEL_ID = process.env.REPORT_CHANNEL_ID;
const SETUP_CHANNEL_ID = process.env.SETUP_CHANNEL_ID;

// Verificações básicas
if (!TOKEN) {
  console.error("❌ Faltando TOKEN no .env");
  process.exit(1);
}
if (!REPORT_CHANNEL_ID || !SETUP_CHANNEL_ID) {
  console.warn("⚠️  Dica: defina REPORT_CHANNEL_ID e SETUP_CHANNEL_ID no .env para tudo funcionar certinho.");
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ],
  partials: [Partials.Message, Partials.Channel]
});

client.once(Events.ClientReady, () => {
  console.log(`✅ Bot logado como ${client.user.tag}`);
  client.user.setActivity("Relatórios de venda", { type: 0 });
});

// ======= HELPERS =======
function parseNumberBR(str) {
  if (!str) return NaN;
  // Remove espaços
  str = String(str).trim();
  // troca separador brasileiro para padrão
  // aceita "1.234,56" ou "1234.56" ou "1234,56" ou "1234"
  const cleaned = str.replace(/\./g, "").replace(",", ".");
  const n = Number(cleaned);
  return isNaN(n) ? NaN : n;
}

function formatBRL(n) {
  try {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);
  } catch {
    return `R$ ${n}`;
  }
}

function buildReportEmbed({ produto, quantidade, custo, total, observacao, authorTag }) {
  return new EmbedBuilder()
    .setTitle('📦 Venda Registrada')
    .addFields(
      { name: 'Produto', value: produto, inline: false },
      { name: 'Quantidade', value: String(quantidade), inline: true },
      { name: 'Custo Unitário', value: formatBRL(custo), inline: true },
      { name: 'Valor Total', value: formatBRL(total), inline: true },
      { name: 'Observações', value: observacao || 'Nenhuma', inline: false }
    )
    .setColor(0x00AE86)
    .setFooter({ text: `Registrado por: ${authorTag}` })
    .setTimestamp();
}

function buildActionRow(authorId) {
  const editButton = new ButtonBuilder()
    .setCustomId(`editar_${authorId}`)
    .setLabel('Editar')
    .setStyle(ButtonStyle.Secondary);

  const deleteButton = new ButtonBuilder()
    .setCustomId(`deletar_${authorId}`)
    .setLabel('Deletar')
    .setStyle(ButtonStyle.Danger);

  return new ActionRowBuilder().addComponents(editButton, deleteButton);
}

// ======= COMANDO SIMPLES DE SETUP =======
// Digite !setup no canal de entrada para o bot postar a mensagem com botão
client.on(Events.MessageCreate, async (message) => {
  try {
    if (message.author.bot) return;
    if (message.content.trim() === "!setup") {
      if (SETUP_CHANNEL_ID && message.channel.id !== SETUP_CHANNEL_ID) {
        return message.reply("❌ Use o comando no canal configurado de entrada.");
      }
      const button = new ButtonBuilder()
        .setCustomId('registrar_venda')
        .setLabel('Registrar Venda')
        .setStyle(ButtonStyle.Primary);

      const row = new ActionRowBuilder().addComponents(button);

      await message.channel.send({
        content: "Clique abaixo para registrar uma nova venda:",
        components: [row]
      });
    }
  } catch (err) {
    console.error("Erro no !setup:", err);
  }
});

// ======= INTERAÇÕES (BOTÕES & MODAIS) =======
client.on(Events.InteractionCreate, async (interaction) => {
  try {
    // --- Abrir modal ao clicar no botão "Registrar Venda"
    if (interaction.isButton() && interaction.customId === 'registrar_venda') {
      const modal = new ModalBuilder()
        .setCustomId('form_venda')
        .setTitle('Registrar Venda');

      const produto = new TextInputBuilder()
        .setCustomId('produto')
        .setLabel('Produto vendido')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

      const quantidade = new TextInputBuilder()
        .setCustomId('quantidade')
        .setLabel('Quantidade')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

      const custo = new TextInputBuilder()
        .setCustomId('custo')
        .setLabel('Custo unitário (R$)')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

      const total = new TextInputBuilder()
        .setCustomId('total')
        .setLabel('Valor total da venda (R$)')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

      const observacao = new TextInputBuilder()
        .setCustomId('observacao')
        .setLabel('Observações (opcional)')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(false);

      modal.addComponents(
        new ActionRowBuilder().addComponents(produto),
        new ActionRowBuilder().addComponents(quantidade),
        new ActionRowBuilder().addComponents(custo),
        new ActionRowBuilder().addComponents(total),
        new ActionRowBuilder().addComponents(observacao)
      );

      await interaction.showModal(modal);
      return;
    }

    // --- Receber dados do modal de NOVA venda
    if (interaction.isModalSubmit() && interaction.customId === 'form_venda') {
      const produto = interaction.fields.getTextInputValue('produto').trim();
      const quantidadeStr = interaction.fields.getTextInputValue('quantidade').trim();
      const custoStr = interaction.fields.getTextInputValue('custo').trim();
      const totalStr = interaction.fields.getTextInputValue('total').trim();
      const observacao = interaction.fields.getTextInputValue('observacao')?.trim() || 'Nenhuma';

      const quantidade = parseInt(parseNumberBR(quantidadeStr));
      const custo = parseNumberBR(custoStr);
      const total = parseNumberBR(totalStr);

      if (!produto || isNaN(quantidade) || quantidade <= 0 || isNaN(custo) || custo < 0 || isNaN(total) || total < 0) {
        await interaction.reply({ content: "❌ Verifique os campos. Use apenas números em Quantidade/Custo/Total (ex: 5, 12,50, 199.90).", ephemeral: true });
        return;
      }

      const embed = buildReportEmbed({
        produto,
        quantidade,
        custo,
        total,
        observacao,
        authorTag: interaction.user.tag
      });

      const row = buildActionRow(interaction.user.id);

      // Envia para o canal de relatórios
      const channel = await client.channels.fetch(REPORT_CHANNEL_ID || interaction.channelId);
      await channel.send({ embeds: [embed], components: [row] });

      await interaction.reply({ content: "✅ Venda registrada com sucesso!", ephemeral: true });
      return;
    }

    // --- Deletar relatório
    if (interaction.isButton() && interaction.customId.startsWith('deletar_')) {
      const ownerId = interaction.customId.split('_')[1];
      if (ownerId !== interaction.user.id) {
        await interaction.reply({ content: "❌ Você não pode deletar relatórios de outros vendedores.", ephemeral: true });
        return;
      }
      await interaction.message.delete().catch(() => {});
      await interaction.reply({ content: "🗑️ Relatório deletado!", ephemeral: true });
      return;
    }

    // --- Editar relatório (reabre modal)
    if (interaction.isButton() && interaction.customId.startsWith('editar_')) {
      const ownerId = interaction.customId.split('_')[1];
      if (ownerId !== interaction.user.id) {
        await interaction.reply({ content: "❌ Você não pode editar relatórios de outros vendedores.", ephemeral: true });
        return;
      }
      // Usamos channelId e messageId no customId do modal para localizar a mensagem depois
      const channelId = interaction.channelId;
      const messageId = interaction.message.id;

      const modal = new ModalBuilder()
        .setCustomId(`form_edicao_${channelId}_${messageId}_${ownerId}`)
        .setTitle('Editar Relatório');

      const produto = new TextInputBuilder()
        .setCustomId('produto')
        .setLabel('Produto vendido (preencha novamente)')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

      const quantidade = new TextInputBuilder()
        .setCustomId('quantidade')
        .setLabel('Quantidade (preencha novamente)')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

      const custo = new TextInputBuilder()
        .setCustomId('custo')
        .setLabel('Custo unitário (R$) (preencha novamente)')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

      const total = new TextInputBuilder()
        .setCustomId('total')
        .setLabel('Valor total da venda (R$) (preencha novamente)')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

      const observacao = new TextInputBuilder()
        .setCustomId('observacao')
        .setLabel('Observações (opcional)')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(false);

      modal.addComponents(
        new ActionRowBuilder().addComponents(produto),
        new ActionRowBuilder().addComponents(quantidade),
        new ActionRowBuilder().addComponents(custo),
        new ActionRowBuilder().addComponents(total),
        new ActionRowBuilder().addComponents(observacao)
      );

      await interaction.showModal(modal);
      return;
    }

    // --- Receber dados do modal de EDIÇÃO
    if (interaction.isModalSubmit() && interaction.customId.startsWith('form_edicao_')) {
      const parts = interaction.customId.split('_'); // ['form', 'edicao', channelId, messageId, ownerId]
      const channelId = parts[2];
      const messageId = parts[3];
      const ownerId = parts[4];

      if (ownerId !== interaction.user.id) {
        await interaction.reply({ content: "❌ Você não pode editar relatórios de outros vendedores.", ephemeral: true });
        return;
      }

      const produto = interaction.fields.getTextInputValue('produto').trim();
      const quantidadeStr = interaction.fields.getTextInputValue('quantidade').trim();
      const custoStr = interaction.fields.getTextInputValue('custo').trim();
      const totalStr = interaction.fields.getTextInputValue('total').trim();
      const observacao = interaction.fields.getTextInputValue('observacao')?.trim() || 'Nenhuma';

      const quantidade = parseInt(parseNumberBR(quantidadeStr));
      const custo = parseNumberBR(custoStr);
      const total = parseNumberBR(totalStr);

      if (!produto || isNaN(quantidade) || quantidade <= 0 || isNaN(custo) || custo < 0 || isNaN(total) || total < 0) {
        await interaction.reply({ content: "❌ Verifique os campos. Use apenas números em Quantidade/Custo/Total (ex: 5, 12,50, 199.90).", ephemeral: true });
        return;
      }

      // Buscar a mensagem original e editar
      const channel = await client.channels.fetch(channelId);
      const msg = await channel.messages.fetch(messageId);

      const embed = buildReportEmbed({
        produto,
        quantidade,
        custo,
        total,
        observacao,
        authorTag: interaction.user.tag
      });

      const row = buildActionRow(ownerId);

      await msg.edit({ embeds: [embed], components: [row] });
      await interaction.reply({ content: "✅ Relatório atualizado!", ephemeral: true });
      return;
    }
  } catch (err) {
    console.error("Erro em InteractionCreate:", err);
    if (interaction.isRepliable()) {
      try { await interaction.reply({ content: "⚠️ Ocorreu um erro. Tente novamente.", ephemeral: true }); } catch {}
    }
  }
});

client.login(TOKEN);
