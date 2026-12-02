import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Cpu,
  Database,
  FileCheck2,
  FileSearch,
  FlaskConical,
  Layers,
  Scale,
  ScanBarcode,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { productApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { addLocalScanHistory } from '../utils/localHistory';

export function LandingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [demoLoading, setDemoLoading] = useState(false);

  const handleExploreDemo = async () => {
    setDemoLoading(true);
    try {
      const res = await productApi.analyze({
        barcode: '0000000000999',
        productName: '[DEMO] Sample Regulatory Screening Lotion',
        brand: 'SafeScan Demonstration Brand',
        category: 'cosmetics',
        manufacturer: 'Synthetic Demo Lab',
        source: 'SafeScan Demonstration Dataset',
        jurisdiction: 'IN',
        ingredients: [
          { rawName: 'Aqua', concentration: null, unit: null, concentrationSource: 'unknown' },
          { rawName: 'Glycerin', concentration: null, unit: null, concentrationSource: 'unknown' },
          {
            rawName: 'Sample Substance A',
            concentration: 1.5,
            unit: '%',
            concentrationSource: 'demo_sample',
          },
          {
            rawName: 'Phenoxyethanol',
            concentration: 0.8,
            unit: '%',
            concentrationSource: 'demo_sample',
          },
          { rawName: 'Niacinamide', concentration: null, unit: null, concentrationSource: 'unknown' },
          { rawName: 'Parfum', concentration: null, unit: null, concentrationSource: 'unknown' },
        ],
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
    } catch {
      navigate('/scan');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="bg-white/90 backdrop-blur border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-teal-700 text-white flex items-center justify-center">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <span className="font-bold text-lg tracking-tight">SafeScan AI</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#why-safescan" className="hover:text-teal-700">
              Why SafeScan
            </a>
            <a href="#how-it-works" className="hover:text-teal-700">
              How It Works
            </a>
            <a href="#categories" className="hover:text-teal-700">
              Categories
            </a>
            <a href="#technology" className="hover:text-teal-700">
              Technology
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800"
              >
                Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-medium text-slate-700 hover:text-teal-700 px-3 py-2"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-white to-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 mb-6">
              <ShieldCheck className="h-3.5 w-3.5" />
              Evidence-Driven Consumer Protection Platform
            </div>

            <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-900">
              SafeScan AI
            </h1>
            <p className="mt-2 text-2xl sm:text-3xl font-bold text-teal-700">
              Scan. Understand. Verify. Decide.
            </p>
            <p className="mt-6 text-lg text-slate-600 leading-relaxed">
              “An evidence-driven AI platform that helps consumers understand product
              ingredients, verify applicable regulatory information and identify what is
              known, unknown and requires attention.”
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                to="/scan"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-teal-700 text-white font-semibold text-sm shadow-sm hover:bg-teal-800 transition-colors"
              >
                <ScanBarcode className="h-4 w-4" />
                Scan a Product
                <ArrowRight className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={handleExploreDemo}
                disabled={demoLoading}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-slate-300 bg-white text-slate-800 font-semibold text-sm hover:bg-slate-100 transition-colors disabled:opacity-60"
              >
                <FlaskConical className="h-4 w-4 text-teal-700" />
                {demoLoading ? 'Generating Demo Analysis...' : 'Explore Demo'}
              </button>
            </div>

            <p className="mt-6 text-xs text-slate-500 max-w-2xl">
              SafeScan AI does not simply tell consumers what to believe. It shows what is
              verified, what requires attention, what is unknown, and the evidence behind each
              finding. Not medical diagnosis, laboratory testing, or legal advice.
            </p>
          </div>
        </div>
      </section>

      {/* Why SafeScan */}
      <section id="why-safescan" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-2xl mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">Why SafeScan?</h2>
          <p className="mt-2 text-slate-600">
            Closing the “Label–Regulation–Reality Gap” with deterministic rules and verifiable
            citations.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              title: 'Understand Ingredients',
              desc: 'Normalize label names, CAS numbers, and INS/E-codes while keeping unknown concentrations transparently marked.',
              icon: Layers,
            },
            {
              title: 'Verify Regulations',
              desc: 'Deterministic checks against jurisdiction-specific rules (FSSAI, CDSCO/BIS, EU 1223/2009) isolated from AI.',
              icon: Scale,
            },
            {
              title: 'See Reliable Evidence',
              desc: 'Every finding surfaces source type, publisher, access date, and a 5-tier reliability rating.',
              icon: BookOpen,
            },
            {
              title: 'Make Informed Decisions',
              desc: 'Track formulation changes over time and export neutral, structured screening reports.',
              icon: CheckCircle2,
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs hover:border-teal-300 transition-colors"
              >
                <div className="h-10 w-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center mb-4">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-semibold text-slate-900">{card.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{card.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="bg-white border-y border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-10">How It Works</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { step: '1. Scan', desc: 'Barcode camera, label photo, or manual search' },
              { step: '2. Extract', desc: 'Editable OCR text & ingredient parsing' },
              { step: '3. Verify', desc: 'Deterministic rules check limits & conditions' },
              { step: '4. Analyze', desc: 'Evidence & Trust Score + knowns vs unknowns' },
              { step: '5. Understand', desc: 'AI explains retrieved evidence clearly' },
              { step: '6. Report', desc: 'Timeline tracking & neutral PDF export' },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5"
              >
                <div className="text-sm font-bold text-teal-700">{item.step}</div>
                <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Product Categories & Key Technology */}
      <section
        id="categories"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-1 lg:grid-cols-2 gap-12"
      >
        <div>
          <h2 className="text-2xl font-bold text-slate-900 mb-4">Product Categories</h2>
          <p className="text-sm text-slate-600 mb-6">
            Structured regulatory screening tailored to consumer product domains.
          </p>
          <div className="flex flex-wrap gap-3">
            {['Food', 'Cosmetics', 'Skincare', 'Haircare', 'Personal Care'].map((cat) => (
              <span
                key={cat}
                className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-sm font-medium text-slate-800 shadow-2xs"
              >
                {cat}
              </span>
            ))}
          </div>
        </div>

        <div id="technology">
          <h2 className="text-2xl font-bold text-slate-900 mb-4">Key Technology</h2>
          <p className="text-sm text-slate-600 mb-6">
            Modular architecture enforcing an Evidence Firewall between deterministic rules and AI.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { name: 'OCR', desc: 'Editable label text extraction', icon: FileSearch },
              { name: 'Explanation Engine', desc: 'Structured summary of retrieved facts', icon: Sparkles },
              { name: 'Regulatory Engine', desc: 'Isolated deterministic rule engine', icon: ShieldAlert },
              { name: 'Evidence Research', desc: 'Curated & Tavily source discovery', icon: Cpu },
              { name: 'Product Database', desc: 'Open Food Facts & local timeline store', icon: Database },
              { name: 'Report Export', desc: 'Neutral PDF screening documentation', icon: FileCheck2 },
            ].map((tech) => {
              const Icon = tech.icon;
              return (
                <div
                  key={tech.name}
                  className="flex items-start gap-3 rounded-lg bg-white border border-slate-200 p-3.5"
                >
                  <Icon className="h-4 w-4 text-teal-700 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{tech.name}</div>
                    <div className="text-xs text-slate-500">{tech.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="bg-white border-t border-slate-200 py-8 text-center text-xs text-slate-500 px-4">
        SafeScan AI — Evidence-driven consumer product screening aid. Does not provide medical
        diagnosis, laboratory verification, or legal advice.
      </footer>
    </div>
  );
}
