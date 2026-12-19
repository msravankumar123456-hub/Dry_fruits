/**
 * Shared configuration for the Dry Fruits Customer Survey website.
 * Only the public Supabase URL and publishable key belong here.
 * NEVER put a service_role or secret key in frontend code.
 */
window.APP_CONFIG = {
  // Change this one line to update your business name across both pages.
  businessName: "Your Dry Fruits Brand",
  businessTagline: "Curated Mixed Dry Fruits & Seeds",

  // Supabase project: dry_Frits (public publishable key only)
  supabaseUrl: "https://vfxfpjlnviqqxckvmcza.supabase.co",
  supabasePublishableKey: "sb_publishable_-uSdUxwRY_mRLZDMu2xBRw_iYUA7KU7",

  // Supabase table name storing survey submissions
  surveyTable: "survey_responses",

  // The 9 dry fruits & seeds shown in Question 1 and analyzed on the Results page
  products: [
    {
      id: "Cashews",
      name: "Cashews",
      localName: "Kaju",
      displayLabel: "Cashews (Kaju)",
      image: "assets/images/cashews.jpg",
      alt: "Whole raw cashew nuts in a ceramic bowl"
    },
    {
      id: "Pistachios",
      name: "Pistachios",
      localName: "Pista",
      displayLabel: "Pistachios (Pista)",
      image: "assets/images/pistachios.jpg",
      alt: "Roasted pistachios in cracked shells in a ceramic bowl"
    },
    {
      id: "Walnuts",
      name: "Walnuts",
      localName: "Akhrot",
      displayLabel: "Walnuts (Akhrot)",
      image: "assets/images/walnuts.jpg",
      alt: "Golden-brown shelled walnut halves in a ceramic bowl"
    },
    {
      id: "Dates",
      name: "Dates",
      localName: "Khajur",
      displayLabel: "Dates (Khajur)",
      image: "assets/images/dates.jpg",
      alt: "Plump glossy brown dates in a ceramic bowl"
    },
    {
      id: "Almonds",
      name: "Almonds",
      localName: "Badam",
      displayLabel: "Almonds (Badam)",
      image: "assets/images/almonds.jpg",
      alt: "Whole plump raw almonds in a ceramic bowl"
    },
    {
      id: "Raisins",
      name: "Raisins",
      localName: "Kismis",
      displayLabel: "Raisins (Kismis)",
      image: "assets/images/raisins.jpg",
      alt: "Golden raisins in a ceramic bowl"
    },
    {
      id: "Pumpkin Seeds",
      name: "Pumpkin Seeds",
      localName: "",
      displayLabel: "Pumpkin Seeds",
      image: "assets/images/pumpkin-seeds.jpg",
      alt: "Green hulled pumpkin seeds in a ceramic bowl"
    },
    {
      id: "Sunflower Seeds",
      name: "Sunflower Seeds",
      localName: "",
      displayLabel: "Sunflower Seeds",
      image: "assets/images/sunflower-seeds.jpg",
      alt: "Raw shelled sunflower seed kernels in a ceramic bowl"
    },
    {
      id: "Anjeer",
      name: "Anjeer",
      localName: "Figs",
      displayLabel: "Anjeer (Figs)",
      image: "assets/images/anjeer.jpg",
      alt: "Sun-dried fig rounds in a ceramic bowl"
    }
  ]
};
