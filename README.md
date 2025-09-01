# Bot de Relatórios de Vendas (Discord)

Bot em **discord.js v14** que registra relatórios de vendas via **botão + modal**, enviando o resultado para um canal específico, com **botões de Editar/Deletar**.

## Rodando localmente
1. Instale Node.js LTS (>=18).
2. Baixe os arquivos e entre na pasta.
3. Renomeie `example.env` para `.env` e preencha:
   ```env
   TOKEN=seu_token
   REPORT_CHANNEL_ID=ID_do_canal_de_relatorios
   SETUP_CHANNEL_ID=ID_do_canal_de_entrada
   ```
4. Instale dependências:
   ```bash
   npm install
   ```
5. Inicie:
   ```bash
   npm start
   ```

No Discord, vá ao canal de entrada e digite `!setup` para o bot postar o botão "Registrar Venda".
