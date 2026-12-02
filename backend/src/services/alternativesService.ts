import axios from 'axios';
import { ProductModel } from '../models/Product.js';
import type {
  EcommerceLink,
  ProductCategory,
  ViableAlternative,
} from '../types/index.js';
import { normalizeIngredients, parseIngredientText } from './ingredientNormalizer.js';
import { evaluatePersonalCompatibility } from './conditionConsiderationsService.js';
import { sanitizeText } from '../utils/sanitize.js';

function buildEcommerceLinks(productQuery: string, category: ProductCategory): EcommerceLink[] {
  const q = encodeURIComponent(productQuery);
  if (category === 'food') {
    return [
      { store: 'Amazon India', url: `https://www.amazon.in/s?k=${q}` },
      { store: 'Flipkart', url: `https://www.flipkart.com/search?q=${q}` },
      { store: 'BigBasket', url: `https://www.bigbasket.com/ps/?q=${q}` },
    ];
  }
  return [
    { store: 'Amazon India', url: `https://www.amazon.in/s?k=${q}` },
    { store: 'Flipkart', url: `https://www.flipkart.com/search?q=${q}` },
    { store: 'Nykaa', url: `https://www.nykaa.com/search/result/?q=${q}` },
    { store: 'Tata 1mg', url: `https://www.1mg.com/search/all?name=${q}` },
  ];
}

function getConditionFriendlySearchTerms(
  category: ProductCategory,
  userConditions: string[]
): string[] {
  const joined = userConditions.join(' ').toLowerCase();
  if (category === 'personal_care') {
    if (joined.includes('sensitive') || joined.includes('ulcer') || joined.includes('sls') || joined.includes('sulfate')) {
      return ['SLS free toothpaste sensitive', 'gentle fluoride toothpaste'];
    }
    if (joined.includes('fluoride') || joined.includes('child')) {
      return ['fluoride free toothpaste', 'kids gentle toothpaste'];
    }
    if (joined.includes('mint') || joined.includes('menthol')) {
      return ['mint free toothpaste herbal', 'unflavored toothpaste'];
    }
    return ['sensitive gentle personal care cleanser'];
  }
  if (category === 'skincare' || category === 'cosmetics') {
    if (joined.includes('eczema') || joined.includes('rosacea') || joined.includes('fragrance')) {
      return ['fragrance free barrier moisturizer', 'gentle ceramide cream'];
    }
    if (joined.includes('acne') || joined.includes('comedogenic')) {
      return ['non comedogenic oil free moisturizer'];
    }
    if (joined.includes('silicone')) {
      return ['silicone free moisturizer skincare'];
    }
    if (joined.includes('retinol') || joined.includes('pregnant') || joined.includes('pregnancy')) {
      return ['pregnancy safe fragrance free skincare'];
    }
    return ['gentle fragrance free skincare'];
  }
  if (category === 'haircare') {
    if (joined.includes('silicone')) {
      return ['sulfate and silicone free shampoo'];
    }
    return ['sulfate free gentle shampoo', 'fragrance free mild shampoo'];
  }
  // Food category allergy-specific e-commerce queries
  if (joined.includes('nightshade')) return ['nightshade free chips snacks'];
  if (joined.includes('gluten') || joined.includes('celiac')) return ['certified gluten free snacks'];
  if (joined.includes('dairy') || joined.includes('lactose')) return ['dairy free vegan snacks'];
  if (joined.includes('peanut') || joined.includes('nut')) return ['nut free allergen safe snacks'];
  if (joined.includes('soy')) return ['soy free snacks'];
  if (joined.includes('sugar') || joined.includes('diabet')) return ['no added sugar snacks'];
  if (joined.includes('sodium') || joined.includes('salt') || joined.includes('hypertension')) {
    return ['low sodium unsalted snacks'];
  }
  if (joined.includes('palm')) return ['palm oil free snacks'];
  return [`${userConditions[0]} free ${category} products`, 'allergen friendly food snacks'];
}

/**
 * Finds candidate products from curated catalog + Open Food/Beauty Facts in the same category,
 * screens their ingredients against the user's allergies/conditions, and returns viable
 * options with e-commerce comparison links.
 */
export async function findViableAlternatives(
  currentProductName: string,
  category: ProductCategory,
  userConditions: string[]
): Promise<ViableAlternative[]> {
  if (userConditions.length === 0) return [];

  const candidates: Array<{
    name: string;
    brand: string;
    category: ProductCategory;
    barcode?: string;
    source: string;
    ingredients: string[];
  }> = [];

  // 1. Local catalog products in same category
  const localProducts = await ProductModel.find({ category }).limit(8).lean();
  for (const p of localProducts) {
    if (p.name.toLowerCase() === currentProductName.toLowerCase()) continue;
    if (p.ingredients && p.ingredients.length > 0) {
      candidates.push({
        name: p.name,
        brand: p.brand,
        category: p.category,
        barcode: p.barcode,
        source: p.source,
        ingredients: p.ingredients,
      });
    }
  }

  // 2. Query Open Food Facts / Open Beauty Facts for condition-friendly items
  const dbUrl =
    category === 'food'
      ? 'https://world.openfoodfacts.org'
      : 'https://world.openbeautyfacts.org';
  const dbName = category === 'food' ? 'Open Food Facts' : 'Open Beauty Facts';
  const searchTerms = getConditionFriendlySearchTerms(category, userConditions);

  try {
    const resp = await axios.get(`${dbUrl}/cgi/search.pl`, {
      params: {
        search_terms: searchTerms[0],
        search_simple: 1,
        action: 'process',
        json: 1,
        page_size: 6,
      },
      timeout: 4500,
      headers: { 'User-Agent': 'SafeScanAI/1.0 (Consumer Protection Research)' },
    });

    const products = Array.isArray(resp.data?.products) ? resp.data.products : [];
    for (const off of products) {
      const rawIng = sanitizeText(
        off.ingredients_text_en || off.ingredients_text || '',
        3000
      );
      if (!off.product_name || rawIng.length < 5) continue;
      if (String(off.product_name).toLowerCase() === currentProductName.toLowerCase()) continue;

      const parsed = parseIngredientText(rawIng).map((i) => i.rawName);
      if (parsed.length === 0) continue;

      candidates.push({
        name: sanitizeText(off.product_name, 160),
        brand: sanitizeText(off.brands || 'Unknown Brand', 100),
        category,
        barcode: off.code || undefined,
        source: dbName,
        ingredients: parsed,
      });
    }
  } catch {
    // External database optional if throttled/offline
  }

  // 3. Deterministically screen every candidate against userConditions
  const viable: ViableAlternative[] = [];
  const seenNames = new Set<string>();

  for (const cand of candidates) {
    const key = cand.name.toLowerCase();
    if (seenNames.has(key)) continue;
    seenNames.add(key);

    const normalized = await normalizeIngredients(
      cand.ingredients.map((rawName) => ({ rawName }))
    );
    const compat = evaluatePersonalCompatibility(normalized, userConditions, cand.category);

    if (compat && compat.status === 'no_known_conflict_found') {
      viable.push({
        productName: cand.name,
        brand: cand.brand,
        category: cand.category,
        barcode: cand.barcode,
        source: cand.source,
        ingredientsCount: cand.ingredients.length,
        sampleIngredients: cand.ingredients.slice(0, 6),
        compatibilityNote: `0 known conflicts flagged for ${userConditions.join(', ')} across ${cand.ingredients.length} listed ingredients (verify physical label on retailer page).`,
        ecommerceLinks: buildEcommerceLinks(`${cand.brand} ${cand.name}`, cand.category),
      });
    }
    if (viable.length >= 4) break;
  }

  // Always include e-commerce condition-filtered comparison links even if open DBs had few ingredients
  if (viable.length === 0) {
    const queryLabel = searchTerms[0];
    viable.push({
      productName: `Search E-Commerce for "${queryLabel}"`,
      brand: 'Multi-Store Comparison',
      category,
      source: 'E-Commerce Condition Search',
      ingredientsCount: 0,
      sampleIngredients: [],
      compatibilityNote: `No pre-verified conflict-free catalog entry with full ingredients matched automatically. Use these store comparisons to inspect ingredient labels before buying for: ${userConditions.join(', ')}.`,
      ecommerceLinks: buildEcommerceLinks(queryLabel, category),
    });
  }

  return viable;
}
