import { z } from 'zod';
import { optionalTrimmedString } from './common.schema.js';

export const catalogProductFormParamsSchema = {
  params: z.object({
    id: z.string().trim().min(1).max(120),
  }),
};

export const locationDistrictsParamsSchema = {
  params: z.object({
    id: z.string().trim().min(1).max(32),
  }),
};

export const locationCitiesParamsSchema = {
  params: z.object({
    id: z.string().trim().min(1).max(120),
  }),
};

export const locationPincodesQuerySchema = {
  query: z.object({
    search: optionalTrimmedString(32).default(''),
  }),
};
