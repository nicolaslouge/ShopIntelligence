export interface AppDefinition {
  name: string;
  category: string;
  patterns: RegExp[];
}

export const APP_REGISTRY: AppDefinition[] = [
  // Email / SMS
  { name: "Klaviyo", category: "Email / SMS", patterns: [/klaviyo\.com/i, /klaviyoforms\.com/i] },
  { name: "Omnisend", category: "Email / SMS", patterns: [/omnisend\.com/i] },
  { name: "Mailchimp", category: "Email / SMS", patterns: [/mailchimp\.com/i, /chimpstatic\.com/i] },
  { name: "Postscript", category: "Email / SMS", patterns: [/postscript\.io/i] },

  // Reviews
  { name: "Judge.me", category: "Reviews", patterns: [/judge\.me/i] },
  { name: "Yotpo", category: "Reviews", patterns: [/yotpo\.com/i] },
  { name: "Stamped", category: "Reviews", patterns: [/stamped\.io/i] },
  { name: "Okendo", category: "Reviews", patterns: [/okendo\.io/i] },

  // Subscriptions
  { name: "ReCharge", category: "Subscriptions", patterns: [/rechargepayments\.com/i] },
  { name: "Skio", category: "Subscriptions", patterns: [/skio\.com/i] },
  { name: "Bold Subscriptions", category: "Subscriptions", patterns: [/boldapps\.net/i] },

  // Loyalty
  { name: "Smile.io", category: "Loyalty", patterns: [/smile\.io/i] },
  { name: "LoyaltyLion", category: "Loyalty", patterns: [/loyaltylion\.com/i] },

  // Support
  { name: "Gorgias", category: "Support", patterns: [/gorgias\.com/i] },
  { name: "Tidio", category: "Support", patterns: [/tidio\.com/i] },
  { name: "Zendesk", category: "Support", patterns: [/zdassets\.com/i, /zendesk\.com\/embeddable/i] },

  // Upsell
  { name: "Zipify OCU", category: "Upsell", patterns: [/zipify\.com/i] },
  { name: "Frequently Bought Together", category: "Upsell", patterns: [/frequently-bought-together/i, /\bfbt-app\b/i] },

  // Search
  { name: "Searchpie", category: "Search", patterns: [/searchpie/i] },
  { name: "Boost Commerce", category: "Search", patterns: [/boost-sd\b/i, /boost-pfs/i] },

  // Localization
  { name: "Weglot", category: "Localization", patterns: [/weglot\.com/i] },
  { name: "Langify", category: "Localization", patterns: [/langify/i] },
];
