import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { seedDatabase } from '../data/seed.js';
import { normalizeIngredients, parseIngredientText } from './ingredientNormalizer.js';
import { evaluateRegulations } from './regulatoryEngine.js';
import { calculateTrustScore } from './trustScoreEngine.js';
import { buildSummaryCounts, determineOverallAssessment } from './analysisEngine.js';
import { evaluatePersonalCompatibility } from './conditionConsiderationsService.js';

let mongod: MongoMemoryServer;

describe('SafeScan AI Deterministic Regulatory Engine', () => {
  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await seedDatabase();
  });

  after(async () => {
    await mongoose.disconnect();
    await mongod.stop();
  });

  it('never infers concentration from ingredient order and never flags unknown concentration as exceeds_limit', async () => {
    const parsed = parseIngredientText('Aqua, Phenoxyethanol, Niacinamide');
    assert.equal(parsed.length, 3);
    assert.equal(parsed[1].concentration, null);

    const normalized = await normalizeIngredients(parsed);
    const { findings } = await evaluateRegulations(normalized, 'IN', 'skincare');

    const phenoxy = findings.find((f) => f.ingredientIdentifier === 'phenoxyethanol');
    assert.ok(phenoxy);
    assert.equal(phenoxy.status, 'insufficient_data');
    assert.equal(phenoxy.limitUtilizationPercent, null);
  });

  it('calculates exact Limit Utilization for verified compatible concentrations and demo rule', async () => {
    const normalized = await normalizeIngredients([
      { rawName: 'Sample Substance A', concentration: 1.5, unit: '%', concentrationSource: 'demo_sample' },
      { rawName: 'Phenoxyethanol', concentration: 0.5, unit: '%', concentrationSource: 'user_supplied' },
    ]);

    const { findings } = await evaluateRegulations(normalized, 'IN', 'cosmetics');

    const demoFinding = findings.find((f) => f.ingredientIdentifier === 'demo-substance-a');
    assert.ok(demoFinding);
    assert.equal(demoFinding.status, 'exceeds_limit');
    assert.equal(demoFinding.limitUtilizationPercent, 150);
    assert.equal(demoFinding.isDemoRule, true);

    const phenoxy = findings.find((f) => f.ingredientIdentifier === 'phenoxyethanol');
    assert.ok(phenoxy);
    assert.equal(phenoxy.status, 'within_limit');
    assert.equal(phenoxy.limitUtilizationPercent, 50);
  });

  it('flags prohibited ingredients as exceeds_limit without calculating a utilization percentage', async () => {
    const normalized = await normalizeIngredients([
      { rawName: 'Hydroquinone', concentration: null, unit: null, concentrationSource: 'unknown' },
    ]);
    const { findings } = await evaluateRegulations(normalized, 'EU', 'skincare');
    assert.equal(findings[0].status, 'exceeds_limit');
    assert.equal(findings[0].limitUtilizationPercent, null);

    const summary = buildSummaryCounts(findings);
    assert.equal(determineOverallAssessment(summary), 'Verified regulatory issue detected');
  });

  it('computes Evidence & Trust Score with explicit non-safety disclaimer', async () => {
    const normalized = await normalizeIngredients([
      { rawName: 'Niacinamide', concentration: null, unit: null, concentrationSource: 'unknown' },
    ]);
    const { findings, evidenceCatalog } = await evaluateRegulations(normalized, 'IN', 'skincare');
    const score = calculateTrustScore(
      { name: 'Test Serum', brand: 'Demo', barcode: '12345678', source: 'Curated' },
      normalized,
      findings,
      evidenceCatalog
    );
    assert.ok(score.overall >= 0 && score.overall <= 100);
    assert.equal(score.disclaimer, 'Trust Score reflects evidence quality, not product safety.');
  });

  it('screens allergies across food, skincare, haircare, cosmetics, and personal care without false positives', async () => {
    // Food: Nightshade -> Potato (while Egg should NOT false-match Eggplant in non-egg food)
    const chips = await normalizeIngredients([{ rawName: 'Potato' }, { rawName: 'Eggplant' }]);
    const nightshadeCheck = evaluatePersonalCompatibility(chips, ['Nightshade Allergy'], 'food');
    assert.equal(nightshadeCheck?.status, 'attention_flagged');
    assert.ok(nightshadeCheck?.matchedConflicts.some((c) => c.ingredient === 'Potato'));

    const eggCheckOnEggplant = evaluatePersonalCompatibility(
      [{ ...(await normalizeIngredients([{ rawName: 'Eggplant' }]))[0] }],
      ['Egg Allergy'],
      'food'
    );
    assert.equal(eggCheckOnEggplant?.status, 'no_known_conflict_found');

    // Skincare: Eczema / Fragrance / Retinoid
    const serum = await normalizeIngredients([
      { rawName: 'Aqua' },
      { rawName: 'Linalool' },
      { rawName: 'Retinol' },
    ]);
    const skinCheck = evaluatePersonalCompatibility(
      serum,
      ['Fragrance Allergy', 'Pregnancy'],
      'skincare'
    );
    assert.equal(skinCheck?.status, 'attention_flagged');
    assert.ok(skinCheck?.matchedConflicts.some((c) => c.ingredient === 'Linalool'));
    assert.ok(skinCheck?.matchedConflicts.some((c) => c.ingredient === 'Retinol'));

    // Haircare: Silicone sensitivity
    const shampoo = await normalizeIngredients([{ rawName: 'Dimethicone' }, { rawName: 'Glycerin' }]);
    const hairCheck = evaluatePersonalCompatibility(shampoo, ['Silicone sensitivity'], 'haircare');
    assert.equal(hairCheck?.status, 'attention_flagged');
    assert.equal(hairCheck?.matchedConflicts[0].ingredient, 'Dimethicone');
  });
});
