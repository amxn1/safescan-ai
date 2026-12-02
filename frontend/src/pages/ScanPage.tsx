import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  FlaskConical,
  ImageUp,
  Loader2,
  Plus,
  ScanBarcode,
  Search,
  Trash2,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { BarcodeScanner } from '../scanner/BarcodeScanner';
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
import { EvidenceFirewallBanner } from '../components/StatusBadge';

type ScanTab = 'barcode' | 'image' | 'manual';

export function ScanPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<ScanTab>('barcode');

  // Product metadata state
  const [productId, setProductId] = useState<string | undefined>(undefined);
  const [barcode, setBarcode] = useState('');
  const [productName, setProductName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<ProductCategory>('skincare');
  const [description, setDescription] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [source, setSource] = useState('Manual Entry');
  const [imageUrl, setImageUrl] = useState('');
  const [completenessScore, setCompletenessScore] = useState<number | null>(null);
  const [jurisdiction, setJurisdiction] = useState<Jurisdiction>(getPreferredJurisdiction());

  // Lookup & OCR state
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupSuccess, setLookupSuccess] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<ProductLookupResult[]>([]);

  // OCR state
  const [ocrLoading, setOcrLoading] = useState(false);
  const [extractedText, setExtractedText] = useState('');
  const [ocrWarnings, setOcrWarnings] = useState<string[]>([]);

  // Editable ingredients list
  const [ingredients, setIngredients] = useState<IngredientSubmission[]>([]);
  const [newIngredientName, setNewIngredientName] = useState('');
  const [newIngredientConc, setNewIngredientConc] = useState('');
  const [newIngredientUnit, setNewIngredientUnit] = useState<'%' | 'mg/kg' | 'ppm' | 'mg/L'>('%');

  // Analysis submission state
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [allergyInput, setAllergyInput] = useState<string>(() =>
    getSavedUserConditions().join(', ')
  );

  const parseUserConditions = (text: string): string[] =>
    text
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

  const applyLookedUpProduct = (p: ProductLookupResult) => {
    setProductId(p._id);
    setBarcode(p.barcode || '');
    setProductName(p.name);
    setBrand(p.brand);
    setCategory(p.category);
    setDescription(p.description || '');
    setManufacturer(p.manufacturer || '');
    setImageUrl(p.image || '');
    setSource(p.source);
    setCompletenessScore(p.completenessScore);
    setExtractedText(p.rawIngredientsText || p.ingredients.join(', '));
    setIngredients(
      p.ingredients.map((raw) => ({
        rawName: raw,
        concentration: null,
        unit: null,
        concentrationSource: 'unknown',
      }))
    );
    setLookupSuccess(
      p.ingredients.length > 0
        ? `Loaded "${p.name}" (${p.ingredients.length} ingredients) from ${p.source}. Review below or analyze.`
        : `Loaded "${p.name}" from ${p.source}, but the public database has no ingredient list for it yet. Please upload a label photo (OCR) or add ingredients below.`
    );
    setLookupError(null);
  };

  const handleBarcodeLookup = async (codeToLookup: string) => {
    const clean = codeToLookup.trim();
    if (!clean) return;
    setBarcode(clean);
    setLookupLoading(true);
    setLookupError(null);
    setLookupSuccess(null);

    try {
      const res = await productApi.getByBarcode(clean);
      // Take the user to a dedicated Product Review page showing ingredients + allergy input
      navigate('/product-review', { state: { product: res.product } });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Product not found. Try manual search, upload an ingredient label image, or enter ingredients manually.';
      setLookupError(msg);
    } finally {
      setLookupLoading(false);
    }
  };

  const handleManualSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setLookupLoading(true);
    setLookupError(null);
    try {
      const res = await productApi.search(searchQuery.trim());
      setSearchResults(res.products);
      if (res.products.length === 0) {
        setLookupError('No matching products found. You can enter product details & ingredients below.');
      }
    } catch {
      setLookupError('Search failed. Please retry or enter ingredients manually.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrLoading(true);
    setLookupError(null);
    setOcrWarnings([]);
    try {
      const res = await productApi.extractLabel(file);
      setExtractedText(res.extractedText);
      setOcrWarnings(res.warnings);
      if (res.ingredients.length > 0) {
        setIngredients(res.ingredients);
      }
      setSource('Label OCR Upload (User Verified)');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'OCR extraction failed. Please enter ingredients manually.';
      setLookupError(msg);
    } finally {
      setOcrLoading(false);
    }
  };

  const parseFromExtractedText = () => {
    if (!extractedText.trim()) return;
    const tokens = extractedText
      .replace(/^ingredients\s*:\s*/i, '')
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    setIngredients(
      tokens.map((t) => ({
        rawName: t,
        concentration: null,
        unit: null,
        concentrationSource: 'unknown',
      }))
    );
  };

  const addIngredientRow = () => {
    if (!newIngredientName.trim()) return;
    const parts = newIngredientName
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (parts.length > 1) {
      setIngredients((prev) => [
        ...prev,
        ...parts.map((p) => ({
          rawName: p,
          concentration: null,
          unit: null,
          concentrationSource: 'unknown' as const,
        })),
      ]);
      setNewIngredientName('');
      setNewIngredientConc('');
      return;
    }

    const parsedConc =
      newIngredientConc.trim() !== '' && !Number.isNaN(Number(newIngredientConc))
        ? Number(newIngredientConc)
        : null;
    setIngredients((prev) => [
      ...prev,
      {
        rawName: parts[0],
        concentration: parsedConc,
        unit: parsedConc !== null ? newIngredientUnit : null,
        concentrationSource: parsedConc !== null ? 'user_supplied' : 'unknown',
      },
    ]);
    setNewIngredientName('');
    setNewIngredientConc('');
  };

  const updateIngredientConc = (index: number, concStr: string) => {
    setIngredients((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        if (concStr.trim() === '') {
          return { ...item, concentration: null, unit: null, concentrationSource: 'unknown' };
        }
        const num = Number(concStr);
        if (Number.isNaN(num)) return item;
        return {
          ...item,
          concentration: num,
          unit: item.unit || '%',
          concentrationSource: 'user_supplied',
        };
      })
    );
  };

  const loadSampleScenario = (preset: 'demo_utilization' | 'skincare' | 'food') => {
    setLookupError(null);
    if (preset === 'demo_utilization') {
      setBarcode('0000000000999');
      setProductName('[DEMO] Sample Regulatory Screening Lotion');
      setBrand('SafeScan Demonstration Brand');
      setCategory('cosmetics');
      setJurisdiction('IN');
      setSource('SafeScan Demonstration Dataset');
      setIngredients([
        { rawName: 'Aqua', concentration: null, unit: null, concentrationSource: 'unknown' },
        { rawName: 'Sample Substance A', concentration: 1.5, unit: '%', concentrationSource: 'demo_sample' },
        { rawName: 'Phenoxyethanol', concentration: 0.8, unit: '%', concentrationSource: 'demo_sample' },
        { rawName: 'Niacinamide', concentration: null, unit: null, concentrationSource: 'unknown' },
      ]);
      setLookupSuccess('Loaded synthetic Demo Scenario illustrating 150% limit utilization.');
    } else if (preset === 'skincare') {
      handleBarcodeLookup('8901030895123');
    } else {
      handleBarcodeLookup('8901234567890');
    }
  };

  const handleRunAnalysis = async () => {
    setAnalyzeError(null);
    const parsedConditions = parseUserConditions(allergyInput);
    setSavedUserConditions(parsedConditions);

    if (!productName.trim()) {
      setAnalyzeError('Please enter a product name before running analysis.');
      return;
    }
    if (ingredients.length === 0 && parsedConditions.length === 0) {
      setAnalyzeError(
        'Please add at least one ingredient (or enter an allergy/condition to search viable e-commerce alternatives).'
      );
      return;
    }

    setAnalyzing(true);
    try {
      const res = await productApi.analyze({
        productId,
        barcode: barcode.trim() || undefined,
        productName: productName.trim(),
        brand: brand.trim() || 'Unknown Brand',
        category,
        description: description.trim() || undefined,
        manufacturer: manufacturer.trim() || undefined,
        image: imageUrl || undefined,
        source,
        jurisdiction,
        userConditions: parsedConditions,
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
        'Analysis failed. Please check inputs and retry.';
      setAnalyzeError(msg);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Smart Product Scanner</h1>
            <p className="text-sm text-slate-600 mt-1">
              Scan a barcode, upload an ingredient label for OCR, or search/enter product data.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => loadSampleScenario('demo_utilization')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-teal-200 bg-teal-50 text-xs font-semibold text-teal-800 hover:bg-teal-100"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              Demo: Limit Utilization
            </button>
            <button
              type="button"
              onClick={() => loadSampleScenario('skincare')}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Sample Skincare
            </button>
            <button
              type="button"
              onClick={() => loadSampleScenario('food')}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Sample Beverage
            </button>
          </div>
        </div>

        <EvidenceFirewallBanner />

        {/* 3 Scan Method Tabs */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="flex border-b border-slate-200 bg-slate-50/70">
            {[
              { id: 'barcode' as ScanTab, label: 'Barcode Scanner', icon: ScanBarcode },
              { id: 'image' as ScanTab, label: 'Label Image OCR', icon: ImageUp },
              { id: 'manual' as ScanTab, label: 'Manual Search & Entry', icon: Search },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 text-xs sm:text-sm font-semibold border-b-2 transition-colors ${
                    activeTab === t.id
                      ? 'border-teal-700 text-teal-800 bg-white'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-5">
            {activeTab === 'barcode' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <BarcodeScanner onDetected={handleBarcodeLookup} />

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Enter Barcode (EAN / UPC)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={barcode}
                        onChange={(e) => setBarcode(e.target.value)}
                        placeholder="e.g. 8901030895123 or 3017620422003"
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                      <button
                        type="button"
                        onClick={() => handleBarcodeLookup(barcode)}
                        disabled={lookupLoading}
                        className="px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-60"
                      >
                        {lookupLoading ? 'Looking up...' : 'Lookup'}
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1.5">
                      Queries local catalog, Open Food Facts, Open Beauty Facts, Open Products Facts &amp; UPCitemdb.
                    </p>

                    {lookupLoading && (
                      <div className="mt-4 flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-xs text-teal-900">
                        <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                        <span>
                          Searching Open Food Facts, Open Beauty Facts, Open Products Facts &amp;
                          UPCitemdb for barcode <strong className="font-mono">{barcode}</strong>...
                        </span>
                      </div>
                    )}

                    {lookupError && !lookupLoading && (
                      <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3 text-xs text-amber-950">
                        <div className="font-semibold flex items-center gap-1.5">
                          <AlertCircle className="h-4 w-4 text-amber-700 shrink-0" />
                          <span>
                            Barcode <span className="font-mono">{barcode}</span> was scanned, but no
                            verified public record matched this exact barcode.
                          </span>
                        </div>
                        <p className="text-amber-900/90">
                          Many regional &amp; personal-care products are missing from crowdsourced
                          barcode databases. You can still analyze this product in seconds:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setActiveTab('manual')}
                            className="px-3 py-1.5 rounded-lg bg-teal-700 text-white font-semibold hover:bg-teal-800"
                          >
                            Search by Product Name
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveTab('image')}
                            className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-950 font-semibold hover:bg-amber-100"
                          >
                            Scan Back Label Photo (OCR)
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'image' && (
              <div className="space-y-4">
                <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center bg-slate-50">
                  <ImageUp className="h-8 w-8 text-teal-700 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-800">
                    Upload Ingredient Label, Packaging, or Product Image
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    JPEG, PNG, or WEBP (max 5 MB). Extracted text is always editable before analysis.
                  </p>
                  <label className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold cursor-pointer hover:bg-teal-800">
                    {ocrLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Running OCR...
                      </>
                    ) : (
                      <>
                        <ImageUp className="h-4 w-4" />
                        Choose Image File
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageUpload}
                      className="hidden"
                      disabled={ocrLoading}
                    />
                  </label>
                </div>

                {ocrWarnings.map((w, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
                  >
                    {w}
                  </div>
                ))}

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">
                      Extracted Text (Editable)
                    </label>
                    <button
                      type="button"
                      onClick={parseFromExtractedText}
                      className="text-xs font-semibold text-teal-700 hover:underline"
                    >
                      Parse into Ingredient List →
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={extractedText}
                    onChange={(e) => setExtractedText(e.target.value)}
                    placeholder="OCR output will appear here, or paste comma-separated ingredients..."
                    className="w-full rounded-lg border border-slate-300 p-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>
            )}

            {activeTab === 'manual' && (
              <div className="space-y-4">
                <form onSubmit={handleManualSearch} className="flex gap-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by product name, brand, or barcode..."
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <button
                    type="submit"
                    disabled={lookupLoading}
                    className="px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-60"
                  >
                    {lookupLoading ? 'Searching...' : 'Search'}
                  </button>
                </form>

                {searchResults.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {searchResults.map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => applyLookedUpProduct(item)}
                        className="text-left rounded-lg border border-slate-200 p-3 hover:border-teal-500 hover:bg-teal-50/40 transition-colors"
                      >
                        <div className="font-semibold text-sm text-slate-900">{item.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {item.brand} • {item.category} • {item.source}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {lookupError && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{lookupError}</span>
              </div>
            )}

            {lookupSuccess && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{lookupSuccess}</span>
              </div>
            )}
          </div>
        </div>

        {/* Product Information & Editable Ingredient List */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Product Information &amp; Editable Ingredients
              </h2>
              <p className="text-xs text-slate-500">
                Verify details before running deterministic regulatory verification. Leave
                concentration blank when unknown — SafeScan never guesses concentrations.
              </p>
            </div>
            {completenessScore !== null && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
                <span className="text-slate-500">Info Reliability: </span>
                <span className="font-mono font-bold text-slate-900">{completenessScore}/100</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Product Name *</label>
              <input
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="e.g. HydraBalance Barrier Serum"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Brand</label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. DermaClarity"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="food">Food &amp; Beverage</option>
                <option value="skincare">Skincare</option>
                <option value="cosmetics">Cosmetics</option>
                <option value="haircare">Haircare</option>
                <option value="personal_care">Personal Care</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Jurisdiction *
              </label>
              <select
                value={jurisdiction}
                onChange={(e) => setJurisdiction(e.target.value as Jurisdiction)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="IN">India (FSSAI / CDSCO)</option>
                <option value="EU">European Union (EC / EFSA)</option>
                <option value="US">United States</option>
                <option value="GLOBAL">Global Reference</option>
              </select>
            </div>
          </div>

          {/* Simple Allergy / Condition Input */}
          <div className="pt-3 border-t border-slate-100 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              What allergy or condition do you have? (Optional)
            </label>
            <input
              type="text"
              value={allergyInput}
              onChange={(e) => {
                setAllergyInput(e.target.value);
                setSavedUserConditions(parseUserConditions(e.target.value));
              }}
              placeholder="Write your allergy or condition (e.g. fragrance, SLS, eczema, sensitive teeth, peanut)..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <p className="text-[11px] text-slate-500">
              SafeScan will check the product ingredients against what you write here and compare
              e-commerce alternatives if a conflict is found.
            </p>
          </div>

          {/* Add Ingredient Row */}
          <div className="pt-2 border-t border-slate-100">
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Add Ingredients (Single or Comma-Separated List)
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={newIngredientName}
                onChange={(e) => setNewIngredientName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addIngredientRow();
                  }
                }}
                placeholder="Ingredient name (e.g. Phenoxyethanol, Tartrazine, Salicylic Acid)"
                className="flex-1 min-w-[220px] rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <input
                type="number"
                step="any"
                min="0"
                value={newIngredientConc}
                onChange={(e) => setNewIngredientConc(e.target.value)}
                placeholder="Conc. (optional)"
                className="w-36 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <select
                value={newIngredientUnit}
                onChange={(e) =>
                  setNewIngredientUnit(e.target.value as '%' | 'mg/kg' | 'ppm' | 'mg/L')
                }
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
              >
                <option value="%">%</option>
                <option value="mg/kg">mg/kg</option>
                <option value="ppm">ppm</option>
                <option value="mg/L">mg/L</option>
              </select>
              <button
                type="button"
                onClick={addIngredientRow}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            </div>
          </div>

          {/* Ingredient List */}
          {ingredients.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
              No ingredients added yet. Scan a barcode, upload a label image, or add ingredients
              above.
            </div>
          ) : (
            <div className="space-y-2">
              {ingredients.map((ing, idx) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2"
                >
                  <span className="text-xs font-mono text-slate-400 w-6">{idx + 1}.</span>
                  <input
                    type="text"
                    value={ing.rawName}
                    onChange={(e) =>
                      setIngredients((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, rawName: e.target.value } : x))
                      )
                    }
                    className="flex-1 min-w-[180px] rounded border border-slate-200 bg-white px-2.5 py-1 text-sm"
                  />
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={ing.concentration ?? ''}
                    onChange={(e) => updateIngredientConc(idx, e.target.value)}
                    placeholder="Conc. Unknown"
                    className="w-32 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-mono"
                  />
                  <select
                    value={ing.unit || '%'}
                    disabled={ing.concentration === null || ing.concentration === undefined}
                    onChange={(e) =>
                      setIngredients((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? {
                                ...x,
                                unit: e.target.value as '%' | 'mg/kg' | 'ppm' | 'mg/L',
                              }
                            : x
                        )
                      )
                    }
                    className="rounded border border-slate-200 bg-white px-2 py-1 text-xs disabled:opacity-50"
                  >
                    <option value="%">%</option>
                    <option value="mg/kg">mg/kg</option>
                    <option value="ppm">ppm</option>
                    <option value="mg/L">mg/L</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setIngredients((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                    title="Remove ingredient"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {analyzeError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              {analyzeError}
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={handleRunAnalysis}
              disabled={analyzing}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-60 shadow-sm"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Running Deterministic Rules &amp; Evidence Engine...
                </>
              ) : (
                'Analyze Product'
              )}
            </button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
