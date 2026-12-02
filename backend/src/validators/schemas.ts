import { z } from 'zod';

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    email: z.string().trim().email('Valid email required').max(160),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128),
    confirmPassword: z.string(),
    preferredJurisdiction: z.enum(['IN', 'EU', 'US', 'GLOBAL']).optional().default('IN'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email required'),
  password: z.string().min(1, 'Password is required'),
});

export const productSearchSchema = z.object({
  query: z.string().trim().min(1, 'Search query is required').max(150),
});

export const ingredientSubmissionSchema = z.object({
  rawName: z.string().trim().min(1).max(200),
  concentration: z.number().min(0).max(1000000).nullable().optional(),
  unit: z.enum(['%', 'mg/kg', 'ppm', 'mg/L']).nullable().optional(),
  concentrationSource: z
    .enum(['label_disclosed', 'user_supplied', 'demo_sample', 'unknown'])
    .optional(),
});

export const analyzeProductSchema = z.object({
  productId: z.string().optional(),
  barcode: z.string().trim().max(64).optional(),
  productName: z.string().trim().min(1, 'Product name is required').max(200),
  brand: z.string().trim().max(120).optional().default('Unknown Brand'),
  category: z.enum(['food', 'cosmetics', 'skincare', 'haircare', 'personal_care']),
  description: z.string().trim().max(1000).optional(),
  manufacturer: z.string().trim().max(120).optional(),
  image: z.string().max(1000).optional(),
  source: z.string().max(120).optional().default('User Submitted'),
  jurisdiction: z.enum(['IN', 'EU', 'US', 'GLOBAL']).default('IN'),
  userConditions: z.array(z.string().trim().max(80)).max(20).optional().default([]),
  ingredients: z
    .array(ingredientSubmissionSchema)
    .max(120)
    .default([]),
});

export const researchSchema = z.object({
  query: z.string().trim().min(2).max(200),
  jurisdiction: z.enum(['IN', 'EU', 'US', 'GLOBAL']).optional().default('IN'),
});

export const generateReportSchema = z.object({
  analysisId: z.string().min(1),
  customContent: z.string().max(30000).optional(),
});

export const adminRegulationSchema = z.object({
  ingredientId: z.string().trim().min(1).max(120),
  ingredientName: z.string().trim().min(1).max(160),
  aliases: z.array(z.string().trim().max(120)).optional().default([]),
  jurisdiction: z.enum(['IN', 'EU', 'US', 'GLOBAL']),
  category: z.enum(['food', 'cosmetics', 'skincare', 'haircare', 'personal_care']),
  maximumValue: z.number().min(0).nullable().optional().default(null),
  unit: z.string().max(20).nullable().optional().default('%'),
  conditions: z.string().trim().min(1).max(1000),
  prohibitionStatus: z.enum([
    'allowed_with_limit',
    'restricted',
    'prohibited',
    'insufficient_data',
  ]),
  regulationName: z.string().trim().min(2).max(250),
  source: z.string().trim().min(2).max(200),
  sourceUrl: z.string().url('Valid official source URL required'),
  effectiveFrom: z.string().trim().min(4).max(30),
  reviewDate: z.string().trim().min(4).max(30),
  lastVerified: z.string().trim().min(4).max(30).optional(),
  curatorStatus: z
    .enum(['verified', 'needs_verification', 'demo_only'])
    .optional()
    .default('verified'),
  version: z.string().trim().max(30).optional().default('1.0.0'),
  isActive: z.boolean().optional().default(true),
  isDemoRule: z.boolean().optional().default(false),
});
