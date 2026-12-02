import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { seedDatabase } from './data/seed.js';
import { createApp } from './app.js';

let mongod: MongoMemoryServer;
let server: http.Server;
let baseUrl = '';

async function request(
  path: string,
  options: { method?: string; body?: unknown; cookie?: string } = {}
) {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.cookie) headers['Cookie'] = options.cookie;

  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const setCookie = res.headers.get('set-cookie');
  const data = (await res.json()) as Record<string, any>;
  return { status: res.status, data, setCookie };
}

describe('SafeScan AI End-to-End API Verification', () => {
  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await seedDatabase();
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}/api`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await mongoose.disconnect();
    await mongod.stop();
  });

  it('serves health check, auth cookies, barcode lookup, analyze + timeline diff, report, and admin RBAC', async () => {
    const health = await request('/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.status, 'ok');

    // Consumer registration + HttpOnly cookie
    const reg = await request('/auth/register', {
      method: 'POST',
      body: {
        name: 'Test Consumer',
        email: 'e2e@safescan.test',
        password: 'Password@1234',
        confirmPassword: 'Password@1234',
        preferredJurisdiction: 'IN',
      },
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.setCookie?.includes('safescan_token='));
    assert.ok(reg.setCookie?.toLowerCase().includes('httponly'));
    const consumerCookie = reg.setCookie!.split(';')[0];

    // Protected /auth/me works with cookie
    const me = await request('/auth/me', { cookie: consumerCookie });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, 'e2e@safescan.test');

    // Consumer blocked from admin routes
    const denied = await request('/admin/overview', { cookie: consumerCookie });
    assert.equal(denied.status, 403);

    // Barcode lookup on curated catalog
    const lookup = await request('/products/8901030895123');
    assert.equal(lookup.status, 200);
    assert.equal(lookup.data.product.name, 'HydraBalance Niacinamide Barrier Serum');

    // Non-existent barcode returns helpful 404
    const missing = await request('/products/NOTFOUND000000000000');
    assert.equal(missing.status, 404);
    assert.ok(missing.data.error.includes('Product not found'));

    // Run 1st Analysis
    const first = await request('/products/analyze', {
      method: 'POST',
      cookie: consumerCookie,
      body: {
        barcode: '0000000000999',
        productName: '[DEMO] Sample Regulatory Screening Lotion',
        brand: 'SafeScan Demonstration Brand',
        category: 'cosmetics',
        jurisdiction: 'IN',
        ingredients: [
          { rawName: 'Aqua' },
          { rawName: 'Sample Substance A', concentration: 1.5, unit: '%', concentrationSource: 'demo_sample' },
        ],
      },
    });
    assert.equal(first.status, 201);
    assert.equal(first.data.analysis.overallAssessment, 'Verified regulatory issue detected');
    assert.equal(first.data.analysis.regulatoryFindings[1].limitUtilizationPercent, 150);

    // Run 2nd Analysis on same product with added ingredient -> Timeline diff detected!
    const second = await request('/products/analyze', {
      method: 'POST',
      cookie: consumerCookie,
      body: {
        barcode: '0000000000999',
        productName: '[DEMO] Sample Regulatory Screening Lotion',
        brand: 'SafeScan Demonstration Brand',
        category: 'cosmetics',
        jurisdiction: 'IN',
        ingredients: [
          { rawName: 'Aqua' },
          { rawName: 'Sample Substance A', concentration: 1.5, unit: '%', concentrationSource: 'demo_sample' },
          { rawName: 'Niacinamide' },
        ],
      },
    });
    assert.equal(second.status, 201);
    assert.ok(
      second.data.timelineChanges.some((c: { type: string }) => c.type === 'ingredient_added')
    );

    // Generate neutral report
    const report = await request('/reports/generate', {
      method: 'POST',
      cookie: consumerCookie,
      body: { analysisId: second.data.analysis._id },
    });
    assert.equal(report.status, 201);
    assert.ok(report.data.report.content.includes('PRODUCT ASSESSMENT REPORT'));
    assert.ok(report.data.report.content.includes('not laboratory verification'));

    // Admin login + rule CRUD
    const adminLogin = await request('/auth/login', {
      method: 'POST',
      body: { email: 'curator@safescan.demo', password: 'CuratorAdmin@2026' },
    });
    assert.equal(adminLogin.status, 200);
    const adminCookie = adminLogin.setCookie!.split(';')[0];

    const createdRule = await request('/admin/regulations', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        ingredientId: 'citric-acid',
        ingredientName: 'Citric Acid',
        jurisdiction: 'IN',
        category: 'skincare',
        maximumValue: null,
        unit: '%',
        conditions: 'Test curator rule',
        prohibitionStatus: 'insufficient_data',
        regulationName: 'Test Curator Reference',
        source: 'Test Source',
        sourceUrl: 'https://cdsco.gov.in/',
        effectiveFrom: '2026-01-01',
        reviewDate: '2027-01-01',
      },
    });
    assert.equal(createdRule.status, 201);
    const ruleMongoId = createdRule.data.regulation._id;

    const delRule = await request(`/admin/regulations/${ruleMongoId}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    assert.equal(delRule.status, 200);
  });
});
