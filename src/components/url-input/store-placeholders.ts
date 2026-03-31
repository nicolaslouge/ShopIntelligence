export const SHOPIFY_STORE_CATEGORIES: Record<string, string[]> = {
  "Activewear": [
    "gymshark.com",
    "aloyoga.com",
    "bombas.com",
  ],
  "Footwear": [
    "allbirds.com",
    "vessi.com",
    "stevemadden.com",
  ],
  "Streetwear & Fashion": [
    "kith.com",
    "rebeccaminkoff.com",
    "kotn.com",
    "frank-and-oak.com",
    "peace-collective.com",
    "pangaia.com",
  ],
  "Skincare & Beauty": [
    "glossier.com",
    "rhode.com",
    "blume.com",
    "kyliecosmetics.com",
    "colourpop.com",
  ],
};

export function randomCategoryPlaceholders(count: number): string[] {
  const categories = Object.values(SHOPIFY_STORE_CATEGORIES);
  const category = categories[Math.floor(Math.random() * categories.length)];
  const shuffled = [...category].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}
