import express, { type Router } from 'express';
import type { CatalogController } from '../../controllers/index.js';
import { validateRequest } from '../../middleware/index.js';
import {
  catalogProductFormParamsSchema,
  locationCitiesParamsSchema,
  locationDistrictsParamsSchema,
  locationPincodesQuerySchema,
} from '../../schemas/index.js';

export function createCatalogRouter(controller: CatalogController): Router {
  const router = express.Router();

  router.get('/catalog/products', controller.listProducts);
  router.get(
    '/catalog/products/:id/form',
    validateRequest(catalogProductFormParamsSchema),
    controller.getProductForm
  );
  router.get('/locations/states', controller.listStates);
  router.get(
    '/locations/states/:id/districts',
    validateRequest(locationDistrictsParamsSchema),
    controller.listDistricts
  );
  router.get(
    '/locations/districts/:id/cities',
    validateRequest(locationCitiesParamsSchema),
    controller.listCities
  );
  router.get(
    '/locations/pincodes',
    validateRequest(locationPincodesQuerySchema),
    controller.searchPincodes
  );

  return router;
}
