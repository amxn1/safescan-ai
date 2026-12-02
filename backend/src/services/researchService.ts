import axios from 'axios';
import { env } from '../config/env.js';
import { EvidenceModel } from '../models/Evidence.js';
import type { EvidenceSourceInput, SourceType } from '../types/index.js';
import { sanitizeRegex, sanitizeText } from '../utils/sanitize.js';

function classifyDomainReliability(url: string): {
  type: SourceType;
  reliability: 1 | 2 | 3 | 4 | 5;
} {
  const lower = url.toLowerCase();
  if (
    lower.includes('fssai.gov.in') ||
    lower.includes('cdsco.gov.in') ||
    lower.includes('eur-lex.europa.eu') ||
    lower.includes('fda.gov') ||
    lower.includes('ec.europa.eu') ||
    lower.includes('who.int') ||
    lower.includes('.gov')
  ) {
    return { type: 'official_government', reliability: 5 };
  }
  if (
    lower.includes('pubmed.ncbi.nlm.nih.gov') ||
    lower.includes('ncbi.nlm.nih.gov') ||
    lower.includes('efsa.europa.eu') ||
    lower.includes('cir-safety.org')
  ) {
    return { type: 'scientific_publication', reliability: 5 };
  }
  if (lower.includes('pubchem') || lower.includes('openfoodfacts') || lower.includes('cosing')) {
    return { type: 'recognized_database', reliability: 3 };
  }
  return { type: 'general_website', reliability: 2 };
}

export interface ResearchResponse {
  query: string;
  usedLiveSearch: boolean;
  disclaimer: string;
  sources: EvidenceSourceInput[];
}

export async function researchEvidence(
  query: string,
  jurisdiction = 'IN'
): Promise<ResearchResponse> {
  const cleanQuery = sanitizeText(query, 200);
  const today = new Date().toISOString().split('T')[0];

  // 1. Always retrieve matching curated authoritative evidence first
  const regex = new RegExp(sanitizeRegex(cleanQuery), 'i');
  const curatedDocs = await EvidenceModel.find({
    $or: [{ title: regex }, { excerpt: regex }, { publisher: regex }],
  })
    .limit(6)
    .lean();

  const curatedSources: EvidenceSourceInput[] = curatedDocs.map((d) => ({
    id: d.evidenceId,
    title: d.title,
    publisher: d.publisher,
    type: d.type,
    url: d.url,
    publishedDate: d.publishedDate,
    accessedDate: d.accessedDate,
    reliability: d.reliability,
    excerpt: d.excerpt,
    isDemo: d.isDemo,
  }));

  // 2. If Tavily API key is configured, perform live authoritative research
  if (env.TAVILY_API_KEY && env.TAVILY_API_KEY.trim().length > 5) {
    try {
      const tavilyQuery = `${cleanQuery} ${
        jurisdiction === 'IN' ? 'FSSAI CDSCO BIS India' : jurisdiction
      } regulation safety scientific evidence`;

      const resp = await axios.post(
        'https://api.tavily.com/search',
        {
          api_key: env.TAVILY_API_KEY,
          query: tavilyQuery,
          search_depth: 'advanced',
          max_results: 6,
          include_answer: false,
        },
        { timeout: 8000 }
      );

      const results = Array.isArray(resp.data?.results) ? resp.data.results : [];
      const liveSources: EvidenceSourceInput[] = results.map(
        (r: { title?: string; url?: string; content?: string }, idx: number) => {
          const url = String(r.url || 'https://example.org');
          const { type, reliability } = classifyDomainReliability(url);
          let publisher = 'Web Source';
          try {
            publisher = new URL(url).hostname.replace(/^www\./, '');
          } catch {
            // keep default
          }
          return {
            id: `tavily-${Date.now()}-${idx}`,
            title: sanitizeText(r.title || 'Retrieved Reference', 200),
            publisher,
            type,
            url,
            accessedDate: today,
            reliability,
            excerpt: sanitizeText(r.content || '', 400),
          };
        }
      );

      // Deduplicate by URL and sort by reliability descending
      const merged = [...curatedSources, ...liveSources];
      const uniqueMap = new Map<string, EvidenceSourceInput>();
      for (const s of merged) {
        if (!uniqueMap.has(s.url)) uniqueMap.set(s.url, s);
      }

      const sorted = Array.from(uniqueMap.values()).sort(
        (a, b) => b.reliability - a.reliability
      );

      return {
        query: cleanQuery,
        usedLiveSearch: true,
        disclaimer:
          'Search snippets and external references are provided for evidence awareness only and are never treated as legal proof or deterministic compliance decisions.',
        sources: sorted,
      };
    } catch (err) {
      console.warn('[Tavily] Search failed, returning curated sources:', (err as Error).message);
    }
  }

  return {
    query: cleanQuery,
    usedLiveSearch: false,
    disclaimer: env.TAVILY_API_KEY
      ? 'Live web research temporarily unavailable; showing curated authoritative records.'
      : 'Showing curated SafeScan authoritative records (configure TAVILY_API_KEY on the backend to enable live web discovery). Search snippets are never treated as legal proof.',
    sources: curatedSources,
  };
}
