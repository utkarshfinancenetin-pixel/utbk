import type { PrismaClient } from '../client.js';

export interface CatalogProductDto {
  id: string;
  slug: string;
  title: string;
  categoryValue: string;
  shortTag: string;
  minAmountPaise: number;
  maxAmountPaise: number;
  minTenureMonths: number;
  maxTenureMonths: number;
  rateSummary: string;
  aprSummary: string;
  processingFeeSummary: string;
  minCibilLabel: string;
  activeFormVersionId: string | null;
  activeFormVersionNumber: number;
}

export type PrismaCatalogRepository = ReturnType<typeof PrismaCatalogRepository>;

export function PrismaCatalogRepository(prisma: PrismaClient) {
  return {
    async listActiveProducts(): Promise<CatalogProductDto[]> {
      const products = await prisma.loanProduct.findMany({
        where: { isActive: true },
        orderBy: { title: 'asc' },
      });

      return products.map((lp) => {
        const schema = (lp.formSchema as Record<string, unknown> | null) ?? {};
        return {
          id: lp.id,
          slug: lp.slug,
          title: lp.title,
          categoryValue: typeof schema.categoryValue === 'string' ? schema.categoryValue : 'Loan',
          shortTag: typeof schema.shortTag === 'string' ? schema.shortTag : 'Flexible Finance',
          minAmountPaise: Number(lp.minAmountPaise),
          maxAmountPaise: Number(lp.maxAmountPaise),
          minTenureMonths: lp.minTenureMonths,
          maxTenureMonths: lp.maxTenureMonths,
          rateSummary: lp.rateSummary,
          aprSummary: typeof schema.aprSummary === 'string' ? schema.aprSummary : lp.rateSummary,
          processingFeeSummary:
            typeof schema.processingFeeSummary === 'string'
              ? schema.processingFeeSummary
              : 'Zero intermediary fee',
          minCibilLabel:
            typeof schema.minCibilLabel === 'string' ? schema.minCibilLabel : '650+ CIBIL Score',
          activeFormVersionId: lp.id,
          activeFormVersionNumber:
            typeof schema.versionNumber === 'number' ? schema.versionNumber : 1,
        };
      });
    },
  };
}
