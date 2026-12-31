import type { ApplicationsService } from '@utkarsh/domain';
import { HTTP_STATUS } from '../constants/index.js';
import { asyncHandler } from '../errors/index.js';
import { sendSuccess } from '../middleware/index.js';
import type { CatalogService } from '../services/index.js';

export type CatalogController = ReturnType<typeof CatalogController>;

export function CatalogController(
  catalogService: CatalogService,
  applicationsService: ApplicationsService
) {
  return {
    listProducts: asyncHandler(async (req, res) => {
    const data = await catalogService.listPublicProducts();
    sendSuccess(req, res, data, HTTP_STATUS.OK);
  }),

    getProductForm: asyncHandler(async (req, res) => {
    const form = await applicationsService.getProductForm(String(req.params.id));
    sendSuccess(req, res, { form }, HTTP_STATUS.OK);
  }),

    listStates: asyncHandler(async (req, res) => {
    const states = await applicationsService.getLocationsStates();
    sendSuccess(req, res, { states }, HTTP_STATUS.OK);
  }),

    listDistricts: asyncHandler(async (req, res) => {
    const districts = await applicationsService.getLocationDistricts(
      String(req.params.id)
    );
    sendSuccess(req, res, { districts }, HTTP_STATUS.OK);
  }),

    listCities: asyncHandler(async (req, res) => {
    const cities = await applicationsService.getLocationCities(
      String(req.params.id)
    );
    sendSuccess(req, res, { cities }, HTTP_STATUS.OK);
  }),

    searchPincodes: asyncHandler(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const pincodes = await applicationsService.searchPincodes(search);
    sendSuccess(req, res, { pincodes }, HTTP_STATUS.OK);
  }),
  };
}
