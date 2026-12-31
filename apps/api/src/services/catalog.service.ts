import type { ServerConfig } from '@utkarsh/config';
import type { PrismaCatalogRepository } from '../repositories/index.js';

export type CatalogService = ReturnType<typeof CatalogService>;

export function CatalogService(
  config: ServerConfig,
  catalogRepo: PrismaCatalogRepository
) {
  return {
    async listPublicProducts() {
    const products = await catalogRepo.listActiveProducts();
    return {
      products,
      features: config.features,
    };
  },
  };
}
