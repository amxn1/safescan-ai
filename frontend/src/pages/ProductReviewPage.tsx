import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ImageUp,
  Loader2,
  Package,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { productApi } from '../services/api';
import type {
  IngredientSubmission,
  Jurisdiction,
  ProductCategory,
  ProductLookupResult,
} from '../types';
import {
  addLocalScanHistory,
  getPreferredJurisdiction,
  getSavedUserConditions,
  setSavedUserConditions,
} from '../utils/localHistory';

const SESSION_KEY = 'safescan_last_scanned_product';

export function ProductReviewPage() {
  const location = useLocation();
  const navigate = useNavigate();

  const initialProduct = (() => {
    const stateProd = (location.state as { product?: ProductLookupResult } | null)?.product;
    if (stateProd) {
      try {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(stateProd));
      } catch {
        // ignore
      }
      return stateProd;
    }
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as ProductLookupResult) : null;
    } catch {
      return null;
    }
  })();

  const [product] = useState<ProductLookupResult | null>(initialProduct);
  const productName = initialProduct?.name || '';
  const brand = initialProduct?.brand || '';
  const category: ProductCategory = initialProduct?.category || 'personal_care';
  const [jurisdiction, setJurisdiction] = useState<Jurisdiction>(getPreferredJurisdiction());
  const [ingredients, setIngredients] = useState<IngredientSubmission[]>(() =>
    (initialProduct?.ingredients || []).map((raw) => ({
      rawName: raw,
      concentration: null,
      unit: null,
      concentrationSource: 'unknown',
    }))
  );
  const [newIngredient, setNewIngredient] = useState('');
  const [allergyInput, setAllergyInput] = useState(() =>
    getSavedUserConditions().join(', ')
  );
  const [ocrLoading, setOcrLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!product) {
      navigate('/scan', { replace: true });
    }
  }, [product, navigate]);

  if (!product) return null;

  const parseUserConditions = (text: string): string[] =>
    text
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

  const handleAddIngredients = () => {
    if (!newIngredient.trim()) return;
    const parts = newIngredient
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    setIngredients((prev) => [
      ...prev,
      ...parts.map((rawName) => ({
        rawName,
        concentration: null,
        unit: null,
        concentrationSource: 'unknown' as const,
      })),
    ]);
    setNewIngredient('');
  };

  const handleLabelOcr = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrLoading(true);
    setError(null);
    try {
      const res = await productApi.extractLabel(file);
      if (res.ingredients.length > 0) {
        setIngredients(res.ingredients);
      } else {
        setError('OCR could not read clear ingredient text from this photo. Try a sharper photo or paste ingredients below.');
      }
    } catch {
      setError('Failed to extract text from image. Please try another photo or enter ingredients manually.');
    } finally {
      setOcrLoading(false);
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const conditions = parseUserConditions(allergyInput);
    setSavedUserConditions(conditions);

    if (ingredients.length === 0 && conditions.length === 0) {
      setError('Add at least one ingredient (or enter your allergy to search e-commerce alternatives).');
      return;
    }

    setAnalyzing(true);
    try {
      const res = await productApi.analyze({
        productId: product._id,
        barcode: product.barcode,
        productName: productName.trim() || product.name,
        brand: brand.trim() || product.brand,
        category,
        description: product.description,
        manufacturer: product.manufacturer,
        image: product.image,
        source: product.source,
        jurisdiction,
        userConditions: conditions,
        ingredients,
      });

      addLocalScanHistory({
        analysisId: res.analysis._id,
        productId: res.analysis.productId,
        productName: res.analysis.productSnapshotMeta.name,
        brand: res.analysis.productSnapshotMeta.brand,
        category: res.analysis.productSnapshotMeta.category,
        barcode: res.analysis.productSnapshotMeta.barcode,
        jurisdiction: res.analysis.jurisdiction,
        trustScore: res.analysis.trustScore.overall,
        overallAssessment: res.analysis.overallAssessment,
        ingredientCount: res.analysis.ingredients.length,
        scannedAt: res.analysis.createdAt,
      });

      navigate(`/analysis/${res.analysis._id}`);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Analysis failed. Please try again.';
      setError(msg);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <DashboardLayout>
      <form onSubmit={handleAnalyze} className="space-y-6 max-w-4xl mx-auto">
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/scan"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-teal-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Scan Another Product
          </Link>
          {product.barcode && (
            <span className="text-xs font-mono text-slate-500">Barcode: {product.barcode}</span>
          )}
        </div>

        {/* Scanned Product Header */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col sm:flex-row items-start gap-5">
          {product.image ? (
            <img
              src={product.image}
              alt={product.name}
              className="h-24 w-24 rounded-xl object-cover border border-slate-200 bg-slate-50 shrink-0"
            />
          ) : (
            <div className="h-24 w-24 rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
              <Package className="h-9 w-9" />
            </div>
          )}
          <div className="flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">{productName}</h1>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold uppercase">
                {category}
              </span>
            </div>
            <p className="text-sm text-slate-600">
              Brand: <strong className="text-slate-800">{brand}</strong>
            </p>
            {product.description && (
              <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                <strong>Description:</strong> {product.description}
              </p>
            )}
            <p className="text-xs text-slate-500">Source: {product.source}</p>
          </div>
        </div>

        {/* Step 1: Ingredients List */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Product Ingredients ({ingredients.length})
              </h2>
              <p className="text-xs text-slate-500">
                Review, edit, or add ingredients from the physical label if anything is missing.
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer hover:bg-slate-100">
              {ocrLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Reading label...
                </>
              ) : (
                <>
                  <ImageUp className="h-3.5 w-3.5 text-teal-700" />
                  Upload Back Label Photo (OCR)
                </>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleLabelOcr}
                className="hidden"
                disabled={ocrLoading}
              />
            </label>
          </div>

          {ingredients.length === 0 ? (
            <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50/50 p-4 text-xs text-amber-900">
              Public barcode databases did not include an ingredient list for this item. Upload a
              photo of the back ingredient label above or paste the ingredients below.
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {ingredients.map((ing, idx) => (
                <div
                  key={idx}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800"
                >
                  <span>{ing.rawName}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setIngredients((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="text-slate-400 hover:text-rose-600"
                    title="Remove ingredient"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <input
              type="text"
              value={newIngredient}
              onChange={(e) => setNewIngredient(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddIngredients();
                }
              }}
              placeholder="Add or paste comma-separated ingredients (e.g. Aqua, Sorbitol, SLS)..."
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <button
              type="button"
              onClick={handleAddIngredients}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
        </div>

        {/* Step 2: Allergy & Condition Check */}
        <div className="bg-white rounded-xl border-2 border-teal-200 p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Write Your Allergy or Condition
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Enter any food allergy, skin condition, or ingredient sensitivity (e.g.,{' '}
              <span className="font-mono">
                nightshade, dairy, gluten, peanut, fragrance, SLS, eczema, sensitive teeth
              </span>
              ).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-3 relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={allergyInput}
                onChange={(e) => setAllergyInput(e.target.value)}
                placeholder="Type your allergy or condition here (optional)..."
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <select
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value as Jurisdiction)}
              className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="IN">India (FSSAI / CDSCO)</option>
              <option value="EU">EU (EC / EFSA)</option>
              <option value="US">United States</option>
              <option value="GLOBAL">Global</option>
            </select>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {error}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={analyzing}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-60 shadow-sm"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Checking Allergy &amp; Analyzing...
                </>
              ) : (
                <>
                  Check Allergy &amp; Analyze
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </DashboardLayout>
  );
}
