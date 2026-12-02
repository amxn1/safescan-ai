import axios from 'axios';
import { ProductModel } from '../models/Product.js';
import type { ProductCategory } from '../types/index.js';
import { sanitizeRegex, sanitizeText } from '../utils/sanitize.js';
import { parseIngredientText } from './ingredientNormalizer.js';

export interface LookedUpProduct {
  _id?: string;
  barcode?: string;
  name: string;
  brand: string;
  category: ProductCategory;
  description?: string;
  manufacturer?: string;
  image?: string;
  ingredients: string[];
  rawIngredientsText?: string;
  source: string;
  sourceUrl?: string;
  lastUpdated?: string;
  completenessScore: number;
  isDemoProduct?: boolean;
}

const OPEN_FACT_DATABASES = [
  {
    name: 'Open Food Facts',
    baseUrl: 'https://world.openfoodfacts.org',
    defaultCategory: 'food' as ProductCategory,
  },
  {
    name: 'Open Beauty Facts',
    baseUrl: 'https://world.openbeautyfacts.org',
    defaultCategory: 'skincare' as ProductCategory,
  },
  {
    name: 'Open Products Facts',
    baseUrl: 'https://world.openproductsfacts.org',
    defaultCategory: 'personal_care' as ProductCategory,
  },
];

function inferCategoryFromOffTags(
  tags: string[] = [],
  fallback: ProductCategory = 'food'
): ProductCategory {
  const joined = tags.join(' ').toLowerCase();
  if (joined.includes('shampoo') || joined.includes('conditioner') || joined.includes('hair')) {
    return 'haircare';
  }
  if (
    joined.includes('skin') ||
    joined.includes('cream') ||
    joined.includes('serum') ||
    joined.includes('moistur') ||
    joined.includes('sunscreen') ||
    joined.includes('lotion')
  ) {
    return 'skincare';
  }
  if (
    joined.includes('toothpaste') ||
    joined.includes('soap') ||
    joined.includes('deodorant') ||
    joined.includes('body-wash') ||
    joined.includes('hygiene')
  ) {
    return 'personal_care';
  }
  if (joined.includes('cosmetic') || joined.includes('makeup') || joined.includes('lipstick')) {
    return 'cosmetics';
  }
  return fallback;
}

function buildDescriptionFromOff(off: Record<string, any>, sourceName: string): string {
  const parts: string[] = [];
  if (off.generic_name_en || off.generic_name) {
    parts.push(sanitizeText(off.generic_name_en || off.generic_name, 240));
  }
  if (off.quantity) {
    parts.push(`Net quantity: ${sanitizeText(String(off.quantity), 60)}`);
  }
  if (off.categories) {
    const cats = String(off.categories)
      .split(',')
      .slice(0, 4)
      .map((s) => s.trim())
      .filter(Boolean)
      .join(', ');
    if (cats) parts.push(`Categories: ${sanitizeText(cats, 160)}`);
  }
  if (off.allergens) {
    const cleanAllergens = String(off.allergens).replace(/en:/g, '').trim();
    if (cleanAllergens) parts.push(`Label allergens noted: ${sanitizeText(cleanAllergens, 140)}`);
  }
  if (parts.length === 0) {
    return `Product record retrieved from ${sourceName}.`;
  }
  return parts.join(' • ');
}

function computeProductCompleteness(p: Partial<LookedUpProduct>): number {
  let score = 15;
  if (p.name && p.name !== 'Unknown Product') score += 20;
  if (p.brand && p.brand !== 'Unknown Brand') score += 15;
  if (p.barcode) score += 15;
  if (p.ingredients && p.ingredients.length > 0) score += 25;
  if (p.image) score += 5;
  if (p.manufacturer || p.description) score += 5;
  return Math.min(100, score);
}

export async function lookupProductByBarcode(
  barcode: string
): Promise<LookedUpProduct | null> {
  const cleanBarcode = barcode.replace(/[^0-9A-Za-z-]/g, '').trim();
  if (!cleanBarcode) return null;

  // 1. Check local MongoDB cache / curated demo catalog first
  const local = await ProductModel.findOne({ barcode: cleanBarcode }).lean();
  if (local) {
    return {
      _id: String(local._id),
      barcode: local.barcode,
      name: local.name,
      brand: local.brand,
      category: local.category,
      description:
        local.description ||
        `${local.category} product by ${local.brand} (${local.ingredients.length} listed ingredients).`,
      manufacturer: local.manufacturer,
      image: local.image,
      ingredients: local.ingredients
        .map((i) => sanitizeText(i, 200))
        .filter((i) => i.length > 0 && i !== '"' && i.toLowerCase() !== '&quot'),
      rawIngredientsText: sanitizeText(
        local.rawIngredientsText || local.ingredients.join(', '),
        6000
      ),
      source: local.source,
      sourceUrl: local.sourceUrl,
      lastUpdated: local.updatedAt ? new Date(local.updatedAt).toISOString() : undefined,
      completenessScore: local.completenessScore,
      isDemoProduct: local.isDemoProduct,
    };
  }

  // 2. Query Open Food Facts, Open Beauty Facts, Open Products Facts, and UPCitemdb in parallel
  const openFactPromises = OPEN_FACT_DATABASES.map(async (db): Promise<LookedUpProduct | null> => {
    try {
      const response = await axios.get(
        `${db.baseUrl}/api/v2/product/${encodeURIComponent(cleanBarcode)}.json`,
        {
          timeout: 5500,
          headers: { 'User-Agent': 'SafeScanAI/1.0 (Consumer Protection Research)' },
        }
      );

      if (response.data?.status === 1 && response.data?.product) {
        const off = response.data.product;
        const rawIngText = sanitizeText(
          off.ingredients_text_en || off.ingredients_text || '',
          6000
        );
        const parsedIng = rawIngText
          ? parseIngredientText(rawIngText).map((i) =>
              i.concentration !== null
                ? `${i.rawName} (${i.concentration}${i.unit || '%'})`
                : i.rawName
            )
          : Array.isArray(off.ingredients)
          ? off.ingredients
              .map((x: { text?: string }) => sanitizeText(x.text || '', 120))
              .filter(Boolean)
          : [];

        const candidate: LookedUpProduct = {
          barcode: cleanBarcode,
          name: sanitizeText(
            off.product_name || off.generic_name || `Product ${cleanBarcode}`,
            200
          ),
          brand: sanitizeText(off.brands || 'Unknown Brand', 120),
          category: inferCategoryFromOffTags(off.categories_tags || [], db.defaultCategory),
          description: buildDescriptionFromOff(off, db.name),
          manufacturer:
            sanitizeText(off.manufacturing_places || off.brands || '', 120) || undefined,
          image: off.image_front_url || off.image_url || '',
          ingredients: parsedIng,
          rawIngredientsText: rawIngText || parsedIng.join(', '),
          source: db.name,
          sourceUrl: `${db.baseUrl}/product/${cleanBarcode}`,
          lastUpdated: off.last_modified_t
            ? new Date(Number(off.last_modified_t) * 1000).toISOString()
            : undefined,
          completenessScore: 0,
        };
        candidate.completenessScore = computeProductCompleteness(candidate);
        return candidate;
      }
    } catch {
      // 404 or timeout expected when barcode is not in this specific database
    }
    return null;
  });

  const upcItemDbPromise = (async (): Promise<LookedUpProduct | null> => {
    try {
      const resp = await axios.get('https://api.upcitemdb.com/prod/trial/lookup', {
        params: { upc: cleanBarcode },
        timeout: 5000,
      });
      const item = resp.data?.items?.[0];
      if (!item || !item.title) return null;
      const candidate: LookedUpProduct = {
        barcode: cleanBarcode,
        name: sanitizeText(item.title, 200),
        brand: sanitizeText(item.brand || 'Unknown Brand', 120),
        category: inferCategoryFromOffTags([item.category || '', item.title || ''], 'personal_care'),
        description: sanitizeText(item.description || item.category || item.title, 400),
        image: Array.isArray(item.images) ? item.images[0] || '' : '',
        ingredients: [],
        rawIngredientsText: '',
        source: 'UPCitemdb',
        completenessScore: 0,
      };
      candidate.completenessScore = computeProductCompleteness(candidate);
      return candidate;
    } catch {
      return null;
    }
  })();

  const settled = await Promise.all([...openFactPromises, upcItemDbPromise]);
  const hits = settled.filter((x): x is LookedUpProduct => x !== null);
  if (hits.length > 0) {
    // Prefer hit with ingredients, then highest completenessScore
    hits.sort((a, b) => {
      if (b.ingredients.length !== a.ingredients.length) {
        return b.ingredients.length - a.ingredients.length;
      }
      return b.completenessScore - a.completenessScore;
    });
    const best = hits[0];

    // If best hit (e.g. UPCitemdb) has product name but 0 ingredients, cross-reference Open Food/Beauty Facts
    if (best.ingredients.length === 0 && best.name && !best.name.startsWith('Product ')) {
      const targetDb =
        best.category === 'food' ? OPEN_FACT_DATABASES[0] : OPEN_FACT_DATABASES[1];
      const stopWords = new Set([
        'toothpaste',
        'activated',
        'action',
        'triple',
        'pack',
        'combo',
        'original',
        'fresh',
        'advanced',
        'formula',
        'natural',
        'with',
        'for',
        'and',
        'the',
      ]);
      const baseWords = best.name
        .replace(/[-–|].*$/, '')
        .replace(/\b\d+\s*(ml|g|gm|oz|pack|pcs|l|kg)\b/gi, '')
        .replace(/[^a-zA-Z0-9\s]/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean);

      const searchVariants: string[] = [];
      const primary = baseWords.slice(0, 4).join(' ');
      if (primary.length >= 3) searchVariants.push(primary);

      const coreWords = baseWords.filter((w) => !stopWords.has(w.toLowerCase()));
      const brandPrefix =
        best.brand && best.brand !== 'Unknown Brand' && best.brand !== 'Singh Cart'
          ? best.brand.split(/\s+/)[0]
          : baseWords[0] || '';
      const compact = Array.from(
        new Set([brandPrefix, ...coreWords].map((w) => w.trim()).filter(Boolean))
      )
        .slice(0, 3)
        .join(' ');
      if (compact.length >= 3 && !searchVariants.includes(compact)) {
        searchVariants.push(compact);
      }
      if (coreWords.length >= 2) {
        const twoWords = coreWords.slice(0, 2).join(' ');
        if (!searchVariants.includes(twoWords)) searchVariants.push(twoWords);
      }

      for (const term of searchVariants) {
        try {
          const searchResp = await axios.get(`${targetDb.baseUrl}/cgi/search.pl`, {
            params: {
              search_terms: term,
              search_simple: 1,
              action: 'process',
              json: 1,
              page_size: 6,
            },
            timeout: 4500,
            headers: { 'User-Agent': 'SafeScanAI/1.0 (Consumer Protection Research)' },
          });
          const candidates = Array.isArray(searchResp.data?.products)
            ? searchResp.data.products
            : [];
          const withIng = candidates.find(
            (c: { ingredients_text_en?: string; ingredients_text?: string }) =>
              (c.ingredients_text_en || c.ingredients_text || '').trim().length > 8
          );
          if (withIng) {
            const rawIngText = sanitizeText(
              withIng.ingredients_text_en || withIng.ingredients_text || '',
              6000
            );
            const parsedIng = parseIngredientText(rawIngText).map((i) =>
              i.concentration !== null
                ? `${i.rawName} (${i.concentration}${i.unit || '%'})`
                : i.rawName
            );
            if (parsedIng.length > 0) {
              best.ingredients = parsedIng;
              best.rawIngredientsText = rawIngText;
              const matchedLabel = withIng.product_name
                ? `matched variant: ${sanitizeText(withIng.product_name, 80)}`
                : 'name cross-reference';
              best.source = `${best.source} + ${targetDb.name} (${matchedLabel} — verify against physical label)`;
              best.completenessScore = computeProductCompleteness(best);
              break;
            }
          }
        } catch {
          // try next variant
        }
      }
    }

    const saved = await ProductModel.create({
      barcode: best.barcode,
      name: best.name,
      brand: best.brand,
      category: best.category,
      description: best.description,
      manufacturer: best.manufacturer,
      image: best.image,
      ingredients: best.ingredients,
      rawIngredientsText: best.rawIngredientsText,
      source: best.source,
      sourceUrl: best.sourceUrl,
      completenessScore: best.completenessScore,
    });
    return { ...best, _id: String(saved._id) };
  }

  return null;
}

export async function searchProducts(query: string): Promise<LookedUpProduct[]> {
  const cleanQuery = sanitizeText(query, 150);
  if (!cleanQuery) return [];

  const regex = new RegExp(sanitizeRegex(cleanQuery), 'i');

  const localResults = await ProductModel.find({
    $or: [{ name: regex }, { brand: regex }, { barcode: regex }, { ingredients: regex }],
  })
    .limit(10)
    .lean();

  const mappedLocal: LookedUpProduct[] = localResults.map((p) => ({
    _id: String(p._id),
    barcode: p.barcode,
    name: p.name,
    brand: p.brand,
    category: p.category,
    description: p.description,
    manufacturer: p.manufacturer,
    image: p.image,
    ingredients: p.ingredients,
    rawIngredientsText: p.rawIngredientsText || p.ingredients.join(', '),
    source: p.source,
    sourceUrl: p.sourceUrl,
    lastUpdated: p.updatedAt ? new Date(p.updatedAt).toISOString() : undefined,
    completenessScore: p.completenessScore,
    isDemoProduct: p.isDemoProduct,
  }));

  const offResults: LookedUpProduct[] = [];
  if (cleanQuery.length >= 3) {
    // Query both Open Food Facts and Open Beauty Facts for broad coverage
    const searchDbs = OPEN_FACT_DATABASES.slice(0, 2);
    await Promise.all(
      searchDbs.map(async (db) => {
        try {
          const resp = await axios.get(`${db.baseUrl}/cgi/search.pl`, {
            params: {
              search_terms: cleanQuery,
              search_simple: 1,
              action: 'process',
              json: 1,
              page_size: 4,
            },
            timeout: 5000,
            headers: { 'User-Agent': 'SafeScanAI/1.0 (Consumer Protection Research)' },
          });

          const products = Array.isArray(resp.data?.products) ? resp.data.products : [];
          for (const off of products) {
            if (!off.product_name && !off.code) continue;
            if (
              off.code &&
              (mappedLocal.some((m) => m.barcode === off.code) ||
                offResults.some((m) => m.barcode === off.code))
            ) {
              continue;
            }

            const rawIngText = sanitizeText(
              off.ingredients_text_en || off.ingredients_text || '',
              4000
            );
            const parsedIng = rawIngText
              ? parseIngredientText(rawIngText).map((i) => i.rawName)
              : [];

            const item: LookedUpProduct = {
              barcode: off.code || undefined,
              name: sanitizeText(off.product_name || 'Unnamed Product', 200),
              brand: sanitizeText(off.brands || 'Unknown Brand', 120),
              category: inferCategoryFromOffTags(off.categories_tags || [], db.defaultCategory),
              description: buildDescriptionFromOff(off, db.name),
              image: off.image_front_small_url || off.image_url || '',
              ingredients: parsedIng,
              rawIngredientsText: rawIngText || parsedIng.join(', '),
              source: db.name,
              sourceUrl: off.code ? `${db.baseUrl}/product/${off.code}` : undefined,
              lastUpdated: off.last_modified_t
                ? new Date(Number(off.last_modified_t) * 1000).toISOString()
                : undefined,
              completenessScore: 0,
            };
            item.completenessScore = computeProductCompleteness(item);
            offResults.push(item);
          }
        } catch (err) {
          console.warn(`[${db.name}] Search failed or timed out:`, (err as Error).message);
        }
      })
    );
  }

  return [...mappedLocal, ...offResults].slice(0, 12);
}
