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

## 3. Cadastrar os modelos (templates)
No painel, abra **Mensagens** (menu lateral): cada mensagem mostra o **texto exato para cadastrar na Meta** (já com {{1}}, {{2}}...), os exemplos a informar e um botão **Copiar texto**.

WhatsApp Manager → **Modelos de mensagem** → Criar. Categoria **Utilidade**, idioma **Português (Brasil)**, nome **igual** ao campo "Nome do modelo" da mensagem. As 3 mensagens iniciais são:
- `pagamento_confirmado` (ao confirmar o sinal)
- `lembrete_1_dia`
- `lembrete_3_horas`

Para **pedir avaliação depois do atendimento**, use o botão "Modelo: pedir avaliação" em Mensagens (modelo `pedido_avaliacao`, enviado 2h depois do fim do atendimento, ajustável) e preencha o **Link de avaliação** (ex.: Google Meu Negócio). A mensagem só sai se o link estiver preenchido.

A aprovação costuma sair em minutos (até 1 dia). **Sempre que mudar o texto de uma mensagem ou criar uma nova, cadastre um modelo novo na Meta** (a Meta não deixa editar o texto de um modelo aprovado sem nova análise) e use o nome dele no painel. Regras da Meta: sem variável no começo ou no fim do texto, sem tabulação.

## 4. Variáveis na Vercel (Settings → Environment Variables, Production)
| Variável | Valor |
|---|---|
| `WHATSAPP_PROVIDER` | `meta` |
| `META_WA_TOKEN` | token permanente do passo 2 |
| `META_WA_PHONE_NUMBER_ID` | ID do número (passo 1) |
| `META_WA_WABA_ID` | opcional: ID da conta do WhatsApp Business; com ele o painel mostra se cada modelo está Aprovado/Em análise/Rejeitado |
| `CRON_SECRET` | texto longo qualquer (ex.: 40 caracteres aleatórios) |

Depois faça **Redeploy**.

## 5. Acionar o agendador a cada 5 minutos
A Vercel Hobby só aceita cron diário. Use um agendador externo gratuito (ex.: cron-job.org): URL `https://SEU-SITE/api/cron/lembretes`, a cada 5 min, com o cabeçalho `Authorization: Bearer <CRON_SECRET>`.

## 6. Testar
1. Antes do token real, defina `WHATSAPP_PROVIDER=simulacao` para ver o fluxo sem enviar nada.
2. Com `meta`, faça um agendamento de teste para o seu celular e pague o sinal: a mensagem de pagamento confirmado chega na hora. Para o lembrete de 3h, agende para daqui a ~3h. Confira em Mensagens → Últimos envios.
3. Falhas aparecem como "Falhou" com o motivo da Meta (ex.: modelo não aprovado, token inválido).
