import fs from 'fs';
import path from 'path';
import bcrypt from 'bcrypt';
import { IngredientModel } from '../models/Ingredient.js';
import { RegulationModel } from '../models/Regulation.js';
import { EvidenceModel } from '../models/Evidence.js';
import { ProductModel } from '../models/Product.js';
import { UserModel } from '../models/User.js';

function loadJson<T>(relativePath: string): T {
  const fullPath = path.resolve(process.cwd(), relativePath);
  const raw = fs.readFileSync(fullPath, 'utf-8');
  return JSON.parse(raw) as T;
}

export async function seedDatabase(): Promise<void> {
  try {
    const evidenceList = loadJson<Array<Record<string, unknown>>>('data/evidence/sources.json');
    for (const ev of evidenceList) {
      await EvidenceModel.updateOne(
        { evidenceId: ev.evidenceId },
        { $setOnInsert: ev },
        { upsert: true }
      );
    }

    const ingredientList = loadJson<Array<Record<string, unknown>>>('data/ingredients/ingredients.json');
    for (const ing of ingredientList) {
      await IngredientModel.updateOne(
        { identifier: ing.identifier },
        { $set: ing },
        { upsert: true }
      );
    }

    const regList = loadJson<Array<Record<string, unknown>>>('data/regulations/regulations.json');
    for (const reg of regList) {
      const { id, officialSource, ...rest } = reg;
      await RegulationModel.updateOne(
        { ruleId: id },
        {
          $setOnInsert: {
            ruleId: id,
            source: officialSource,
            ...rest,
          },
        },
        { upsert: true }
      );
    }

    const productList = loadJson<Array<Record<string, unknown>>>('data/products/demo-products.json');
    for (const prod of productList) {
      await ProductModel.updateOne(
        { barcode: prod.barcode },
        { $setOnInsert: prod },
        { upsert: true }
      );
    }

    // Seed demo consumer and admin curator accounts if not present
    const demoConsumerEmail = 'consumer@safescan.demo';
    const existingConsumer = await UserModel.findOne({ email: demoConsumerEmail });
    if (!existingConsumer) {
      const passwordHash = await bcrypt.hash('ConsumerDemo@2026', 10);
      await UserModel.create({
        name: 'Demo Consumer',
        email: demoConsumerEmail,
        passwordHash,
        role: 'consumer',
        preferredJurisdiction: 'IN',
      });
    }

    const demoAdminEmail = 'curator@safescan.demo';
    const existingAdmin = await UserModel.findOne({ email: demoAdminEmail });
    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash('CuratorAdmin@2026', 10);
      await UserModel.create({
        name: 'Regulatory Curator',
        email: demoAdminEmail,
        passwordHash,
        role: 'admin',
        preferredJurisdiction: 'IN',
      });
    }

    console.log('[Seed] Curated ingredients, regulations, evidence, and demo catalog synchronized.');
  } catch (err) {
    console.error('[Seed] Failed to seed database:', err);
  }
}

// Allow direct execution via `npm run seed`
if (process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js')) {
  import('../config/database.js').then(async ({ connectDatabase, disconnectDatabase }) => {
    await connectDatabase();
    await seedDatabase();
    await disconnectDatabase();
  });
}
