export interface CategoryTileMeta {
  id: string;
  label: string;
  subtitle: string;
  imageUrl: string;
}

export const FALLBACK_PRODUCE_IMAGE =
  "https://images.unsplash.com/photo-1488459716781-31db52582fe9?auto=format&fit=crop&w=900&q=80";

export const CATEGORY_TILES: CategoryTileMeta[] = [
  {
    id: "All",
    label: "All Harvest",
    subtitle: "Fresh daily picks",
    imageUrl:
      "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "Leafy Greens",
    label: "Leafy Greens",
    subtitle: "Pechay & Kangkong",
    imageUrl:
      "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "Vegetables",
    label: "Vegetables",
    subtitle: "Pinakbet & Gulay",
    imageUrl:
      "https://images.unsplash.com/photo-1518843875459-f738682238a6?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "Root Crops",
    label: "Root Crops",
    subtitle: "Carrots & Labanos",
    imageUrl:
      "https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "Fruits",
    label: "Fruits",
    subtitle: "Berries & Calamansi",
    imageUrl:
      "https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "Spices & Aromatics",
    label: "Aromatics",
    subtitle: "Luya, Garlic, Onion",
    imageUrl:
      "https://images.unsplash.com/photo-1540148426945-6cf22a6b2383?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "Value Bundles",
    label: "Sulit Packs",
    subtitle: "Sinigang Bundles",
    imageUrl:
      "https://images.unsplash.com/photo-1488459716781-31db52582fe9?auto=format&fit=crop&w=400&q=80",
  },
];

const KEYWORD_IMAGES: { match: RegExp; url: string }[] = [
  {
    match: /pechay|bok choy|wombok/i,
    url: "https://images.unsplash.com/photo-1594282486552-05b4d80fbb9f?auto=format&fit=crop&w=600&q=80",
  },
  {
    match: /kangkong|spinach|malunggay/i,
    url: "https://images.unsplash.com/photo-1576045057995-568f588f82fb?auto=format&fit=crop&w=600&q=80",
  },
  {
    match: /lettuce|romaine/i,
    url: "https://images.unsplash.com/photo-1622206151226-18ca2c9ab4a1?auto=format&fit=crop&w=600&q=80",
  },
  {
    match: /carrot/i,
    url: "https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?auto=format&fit=crop&w=600&q=80",
  },
  {
    match: /sweet potato|kamote|camote/i,
    url: "https://images.unsplash.com/photo-1578424105824-3868be58dc8d?auto=format&fit=crop&w=600&q=80",
  },
  {
    match: /tomato|kamatis/i,
    url: "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80",
  },
  {
    match: /kalabasa|squash|pumpkin/i,
    url: "https://images.unsplash.com/photo-1570586437263-ab629fccc818?auto=format&fit=crop&w=600&q=80",
  },
  {
    match: /talong|eggplant/i,
    url: "https://images.unsplash.com/photo-1615484477778-ca3b77940c25?auto=format&fit=crop&w=600&q=80",
  },
  {
    match: /strawberr/i,
    url: "https://images.unsplash.com/photo-1464965911861-746a04b4bca6?auto=format&fit=crop&w=600&q=80",
  },
  {
    match: /calamansi|lime|lemon|citrus/i,
    url: "https://images.unsplash.com/photo-1582979512210-99b6a53386f9?auto=format&fit=crop&w=600&q=80",
  },
  {
    match: /banana|saba/i,
    url: "https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=600&q=80",
  },
  {
    match: /papaya/i,
    url: "https://images.unsplash.com/photo-1517282009859-f000ec3b26fe?auto=format&fit=crop&w=600&q=80",
  },
  {
    match: /ginger|luya/i,
    url: "https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=600&q=80",
  },
  {
    match: /garlic/i,
    url: "https://images.unsplash.com/photo-1540148426945-6cf22a6b2383?auto=format&fit=crop&w=600&q=80",
  },
  {
    match: /onion|sibuyas/i,
    url: "https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=600&q=80",
  },
  {
    match: /beans|sitaw|okra|ampalaya/i,
    url: "https://images.unsplash.com/photo-1567375698348-5d9d5ae99de0?auto=format&fit=crop&w=600&q=80",
  },
  {
    match: /radish|labanos/i,
    url: "https://images.unsplash.com/photo-1593105544559-ecb03bf76f82?auto=format&fit=crop&w=600&q=80",
  },
  {
    match: /sinigang|pack|bundle/i,
    url: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80",
  },
];

const CATEGORY_FALLBACK: Record<string, string> = {
  "Leafy Greens":
    "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=600&q=80",
  Vegetables:
    "https://images.unsplash.com/photo-1518843875459-f738682238a6?auto=format&fit=crop&w=600&q=80",
  "Root Crops":
    "https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?auto=format&fit=crop&w=600&q=80",
  Fruits:
    "https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=600&q=80",
  "Spices & Aromatics":
    "https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=600&q=80",
  "Value Bundles":
    "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80",
};

export function getProduceImageUrl(
  name: string,
  category: string,
  customUrl?: string | null
): string {
  if (customUrl && customUrl.trim()) return customUrl.trim();
  for (const entry of KEYWORD_IMAGES) {
    if (entry.match.test(name)) return entry.url;
  }
  return CATEGORY_FALLBACK[category] ?? FALLBACK_PRODUCE_IMAGE;
}

export function getFarmImageUrl(
  farmName: string,
  customUrl?: string | null
): string {
  if (customUrl && customUrl.trim()) return customUrl.trim();
  const n = farmName.toLowerCase();
  if (n.includes("dalaguete") || n.includes("highland")) {
    return "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=800&q=80";
  }
  if (n.includes("busay")) {
    return "https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=800&q=80";
  }
  return "https://images.unsplash.com/photo-1595855759920-86582396756a?auto=format&fit=crop&w=800&q=80";
}
