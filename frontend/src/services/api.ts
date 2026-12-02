import axios from 'axios';
import type {
  AnalysisRecord,
  IngredientSubmission,
  Jurisdiction,
  ProductCategory,
  ProductLookupResult,
  ProductSnapshot,
  RegulationRule,
  TimelineChange,
  User,
} from '../types';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  timeout: 25000,
});

export const authApi = {
  register: (payload: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
    preferredJurisdiction?: Jurisdiction;
  }) => api.post<{ user: User }>('/auth/register', payload).then((r) => r.data),

  login: (payload: { email: string; password: string }) =>
    api.post<{ user: User }>('/auth/login', payload).then((r) => r.data),

  logout: () => api.post('/auth/logout').then((r) => r.data),

  me: () => api.get<{ user: User }>('/auth/me').then((r) => r.data),
};

export const productApi = {
  getByBarcode: (barcode: string) =>
    api
      .get<{ product: ProductLookupResult }>(`/products/${encodeURIComponent(barcode)}`)
      .then((r) => r.data),

  search: (query: string) =>
    api
      .post<{ products: ProductLookupResult[] }>('/products/search', { query })
      .then((r) => r.data),

  extractLabel: (file: File) => {
    const form = new FormData();
    form.append('image', file);
    return api
      .post<{
        extractedText: string;
        ingredients: IngredientSubmission[];
        confidence: number;
        warnings: string[];
      }>('/products/extract', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 45000,
      })
      .then((r) => r.data);
  },

  analyze: (payload: {
    productId?: string;
    barcode?: string;
    productName: string;
    brand?: string;
    category: ProductCategory;
    description?: string;
    manufacturer?: string;
    image?: string;
    source?: string;
    jurisdiction: Jurisdiction;
    userConditions?: string[];
    ingredients: IngredientSubmission[];
  }) =>
    api
      .post<{ analysis: AnalysisRecord; timelineChanges: TimelineChange[] }>(
        '/products/analyze',
        payload
      )
      .then((r) => r.data),

  getHistory: (productId: string) =>
    api
      .get<{ productId: string; snapshots: ProductSnapshot[] }>(
        `/products/${productId}/history`
      )
      .then((r) => r.data),
};

export const analysisApi = {
  list: () => api.get<{ analyses: AnalysisRecord[] }>('/analyses').then((r) => r.data),

  getById: (id: string) =>
    api
      .get<{ analysis: AnalysisRecord; timeline: ProductSnapshot[] }>(`/analyses/${id}`)
      .then((r) => r.data),

  remove: (id: string) => api.delete(`/analyses/${id}`).then((r) => r.data),

  getTimeline: (productId: string) =>
    api
      .get<{ productId: string; snapshots: ProductSnapshot[] }>(`/timeline/${productId}`)
      .then((r) => r.data),

  generateReport: (analysisId: string, customContent?: string) =>
    api
      .post<{
        report: {
          _id: string;
          title: string;
          content: string;
          structuredData: Record<string, unknown>;
          createdAt: string;
        };
      }>('/reports/generate', { analysisId, customContent })
      .then((r) => r.data),

  listReports: () =>
    api
      .get<{
        reports: Array<{
          _id: string;
          analysisId: string;
          title: string;
          content: string;
          createdAt: string;
        }>;
      }>('/reports')
      .then((r) => r.data),
};

export const referenceApi = {
  listIngredients: (q = '') =>
    api.get('/ingredients', { params: { q } }).then((r) => r.data),

  getIngredient: (identifier: string) =>
    api.get(`/ingredients/${encodeURIComponent(identifier)}`).then((r) => r.data),

  searchRegulations: (params: { q?: string; jurisdiction?: string; category?: string }) =>
    api.get<{ regulations: RegulationRule[] }>('/regulations/search', { params }).then((r) => r.data),

  research: (query: string, jurisdiction: Jurisdiction = 'IN') =>
    api.post('/research', { query, jurisdiction }).then((r) => r.data),
};

export const adminApi = {
  overview: () =>
    api
      .get<{
        stats: {
          totalRules: number;
          pendingReviews: number;
          totalIngredients: number;
          totalEvidence: number;
        };
        regulations: RegulationRule[];
      }>('/admin/overview')
      .then((r) => r.data),

  createRule: (payload: Partial<RegulationRule>) =>
    api.post<{ regulation: RegulationRule }>('/admin/regulations', payload).then((r) => r.data),

  updateRule: (id: string, payload: Partial<RegulationRule>) =>
    api
      .put<{ regulation: RegulationRule }>(`/admin/regulations/${id}`, payload)
      .then((r) => r.data),

  deleteRule: (id: string) =>
    api.delete(`/admin/regulations/${id}`).then((r) => r.data),
};
