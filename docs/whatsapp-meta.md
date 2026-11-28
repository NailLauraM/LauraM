# Lembretes por WhatsApp com a API oficial da Meta (passo a passo)

O sistema já calcula e agenda os lembretes. Para enviar de verdade, falta ligar a conta da Meta. Nada de senha ou token vai em chat ou no código: tudo fica em **variáveis de ambiente da Vercel**.

## 1. Conta e número
1. Crie/entre no **Meta Business** (business.facebook.com) e verifique a empresa (CNPJ/MEI ou documento; pode levar de minutos a alguns dias).
2. Em **developers.facebook.com** → Meus apps → Criar app → tipo **Empresa** → adicione o produto **WhatsApp**.
3. Em WhatsApp → **Configuração da API**: adicione o número que vai enviar os lembretes e confirme por SMS/ligação.
   - Use um número **dedicado**. Se for o número atual da Laura, ele deixa de funcionar no app comum do WhatsApp, a menos que a Meta ofereça o modo de coexistência para a conta.
4. Anote o **ID do número de telefone** (Phone Number ID).
5. Cadastre uma **forma de pagamento** em Configurações do WhatsApp Business (a Meta cobra por mensagem de lembrete).

## 2. Token permanente
1. Meta Business → Configurações → **Usuários do sistema** → crie um usuário (Admin) e atribua o app e a conta do WhatsApp.
2. **Gerar token** com as permissões `whatsapp_business_messaging` e `whatsapp_business_management`, sem expiração. Guarde só na Vercel (passo 4).

## 3. Cadastrar os 2 modelos (templates)
WhatsApp Manager → **Modelos de mensagem** → Criar. Categoria **Utilidade**, idioma **Português (Brasil)**.

**Modelo 1** – nome: `lembrete_1_dia`
```
Oi, {{1}}! 💅 Lembrete do seu horário amanhã, {{2}} às {{3}}, para {{4}}. Te espero! Se precisar remarcar, é só me avisar.
```
Exemplos: Maria / 05/12/2026 / 14:30 / Alongamento em gel

**Modelo 2** – nome: `lembrete_3_horas`
```
Oi, {{1}}! Daqui a pouco é o seu horário: hoje às {{2}}, para {{3}}. Te espero! 💖
```
Exemplos: Maria / 14:30 / Alongamento em gel

A aprovação costuma sair em minutos (até 1 dia). Se usar outros nomes, informe-os nas variáveis abaixo. A ordem das variáveis precisa ser mantida: modelo 1 = nome, data, hora, serviço; modelo 2 = nome, hora, serviço.

## 4. Variáveis na Vercel (Settings → Environment Variables, Production)
| Variável | Valor |
|---|---|
| `WHATSAPP_PROVIDER` | `meta` |
| `META_WA_TOKEN` | token permanente do passo 2 |
| `META_WA_PHONE_NUMBER_ID` | ID do número (passo 1) |
| `META_WA_TEMPLATE_24H` | opcional, padrão `lembrete_1_dia` |
| `META_WA_TEMPLATE_3H` | opcional, padrão `lembrete_3_horas` |
| `CRON_SECRET` | texto longo qualquer (ex.: 40 caracteres aleatórios) |

Depois faça **Redeploy**.

## 5. Acionar o agendador a cada 5 minutos
A Vercel Hobby só aceita cron diário. Use um agendador externo gratuito (ex.: cron-job.org): URL `https://SEU-SITE/api/cron/lembretes`, a cada 5 min, com o cabeçalho `Authorization: Bearer <CRON_SECRET>`.

## 6. Testar
1. Antes do token real, defina `WHATSAPP_PROVIDER=simulacao` para ver o fluxo sem enviar nada.
2. Com `meta`, faça um agendamento de teste para o seu celular (com sinal pago) para daqui a ~3h e confira em Configurações → Lembretes → Últimos envios.
3. Falhas aparecem como "Falhou" com o motivo da Meta (ex.: modelo não aprovado, token inválido).
