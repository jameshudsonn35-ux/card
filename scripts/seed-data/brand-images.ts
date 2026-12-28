const iconByBrand: Record<string, string> = {
  Apple: "apple",
  "Google Play": "google-play",
  Microsoft: "microsoft",
  Steam: "steam",
  PlayStation: "playstation",
  Xbox: "xbox",
  "Razer Gold": "razer",
  Roblox: "roblox",
  Nintendo: "nintendo",
  Amazon: "amazon",
  Walmart: "walmart",
  Target: "target",
  eBay: "ebay",
  "Best Buy": "best-buy",
  Nike: "nike",
  Adidas: "adidas",
  Nordstrom: "nordstrom",
  Visa: "visa",
  Mastercard: "mastercard",
  "American Express": "american-express",
  Netflix: "netflix",
  Spotify: "spotify",
  Hulu: "hulu",
  Twitch: "twitch",
  DoorDash: "doordash",
  "Uber Eats": "uber-eats",
  Starbucks: "starbucks",
  "Home Depot": "home-depot",
  "Lowe's": "lowes",
  Airbnb: "airbnb",
};

const faviconDomainByBrand: Record<string, string> = {
  "Foot Locker": "footlocker.com",
  Nordstrom: "nordstrom.com",
  Sephora: "sephora.com",
  "Ulta Beauty": "ulta.com",
  Vanilla: "vanillagift.com",
};

export function getSeededBrandImageUrl(brandName: string): string {
  const icon = iconByBrand[brandName];
  if (icon) return `https://cdn.jsdelivr.net/npm/@thesvg/static@4.1.11/dist/svg/${icon}/default.svg`;
  const domain = faviconDomainByBrand[brandName];
  if (domain) return `https://www.google.com/s2/favicons?domain=${domain}&sz=128`;
  throw new Error(`Missing logo mapping for seeded gift card brand: ${brandName}`);
}
