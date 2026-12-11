// Tudo que aparece na tela do link da bio pode ser editado aqui.
export const content = {
  name: "Laura M. Nail Designer",
  badge: "Nail Designer · Fortaleza",
  // Endereço do studio (rodapé). "query" é o texto usado para abrir a rota no Maps/Waze.
  address: { label: "Rua Professor José Silveira, 1634 - Passaré", query: "Rua Professor José Silveira, 1634, Passaré, Fortaleza - CE" },
  headline: "Seu momento de cuidado começa aqui.",
  subheadline:
    "Escolha seu horário, fale diretamente com a Laura ou acompanhe os trabalhos do Studio.",

  // Fotos padrão da tela inicial. No painel da Laura dá para trocar cada uma.
  photos: {
    hero: "/images/laura.jpg",
    agendar: "/images/unha-1.jpg",
    whatsapp: "/images/unha-2.jpg",
    instagram: "/images/unha-3.jpg",
  },
  heroPhotoAlt: "Laura, nail designer, segurando pincéis e esmaltes",

  links: {
    agendar: "/agendar",
    whatsapp:
      "https://api.whatsapp.com/send/?phone=5585981073215&text=Ol%C3%A1%2C+Laura%21+Gostaria+de+falar+sobre+um+atendimento.&type=phone_number&app_absent=0",
    instagram: "https://instagram.com/nails.bylauramelo",
  },
  instagramHandle: "@nails.bylauramelo",

  cards: {
    agendar: {
      title: "Agendar atendimento",
      text: "Escolha o serviço, o dia e o horário.",
      cta: "Reservar meu horário",
    },
    whatsapp: {
      title: "Falar no WhatsApp",
      text: "Tire dúvidas direto com a Laura.",
    },
    instagram: {
      title: "Instagram",
      text: "@nails.bylauramelo",
    },
  },
};
