import { loadServerConfig } from '@utkarsh/config';
import { USER_ROLES } from '@utkarsh/contracts';
import { LeadsService, ROLE_PERMISSIONS, hashPassword } from '@utkarsh/domain';
import { buildSyntheticLeadBatch, buildSyntheticStaff } from '@utkarsh/testing';
import {
  PrismaAuditRepository,
  PrismaIdentityRepository,
  PrismaLeadsRepository,
  PrismaOutboxRepository,
  PrismaUnitOfWork,
  createPrismaClient,
  runMigrations,
} from './index.js';

const ROLE_LABELS: Record<(typeof USER_ROLES)[number], string> = {
  SUPER_ADMIN: 'Super Administrator',
  ADMIN: 'Operations Administrator',
  TEAM_LEAD: 'Team Lead',
  STAFF: 'Loan Operations Staff',
  SUPPORT_AGENT: 'Support Agent',
  FINANCE_REVIEWER: 'Finance Reviewer',
  AUDITOR: 'Compliance Auditor',
  CUSTOMER: 'Customer',
};

const SEED_PRODUCTS = [
  {
    slug: 'personal-loan',
    title: 'Personal Loan',
    minAmountPaise: 5_000_000n,
    maxAmountPaise: 250_000_000n,
    minTenureMonths: 12,
    maxTenureMonths: 60,
    rateSummary: '10.99% – 18.50% p.a.',
    formSchema: { steps: ['personal', 'employment', 'loan', 'documents', 'review'] },
  },
  {
    slug: 'business-loan',
    title: 'Business Loan',
    minAmountPaise: 10_000_000n,
    maxAmountPaise: 1_000_000_000n,
    minTenureMonths: 12,
    maxTenureMonths: 60,
    rateSummary: '12.50% – 20.00% p.a.',
    formSchema: { steps: ['personal', 'business', 'loan', 'documents', 'review'] },
  },
  {
    slug: 'home-loan',
    title: 'Home Loan',
    minAmountPaise: 50_000_000n,
    maxAmountPaise: 5_000_000_000n,
    minTenureMonths: 60,
    maxTenureMonths: 360,
    rateSummary: '8.50% – 11.25% p.a.',
    formSchema: { steps: ['personal', 'property', 'loan', 'documents', 'review'] },
  },
  {
    slug: 'loan-against-property',
    title: 'Loan Against Property',
    minAmountPaise: 50_000_000n,
    maxAmountPaise: 3_000_000_000n,
    minTenureMonths: 36,
    maxTenureMonths: 180,
    rateSummary: '9.50% – 13.50% p.a.',
    formSchema: { steps: ['personal', 'property', 'loan', 'documents', 'review'] },
  },
  {
    slug: 'vehicle-loan',
    title: 'Vehicle Loan',
    minAmountPaise: 10_000_000n,
    maxAmountPaise: 500_000_000n,
    minTenureMonths: 12,
    maxTenureMonths: 84,
    rateSummary: '9.25% – 14.00% p.a.',
    formSchema: { steps: ['personal', 'vehicle', 'loan', 'documents', 'review'] },
  },
  {
    slug: 'education-loan',
    title: 'Education Loan',
    minAmountPaise: 10_000_000n,
    maxAmountPaise: 400_000_000n,
    minTenureMonths: 24,
    maxTenureMonths: 120,
    rateSummary: '9.75% – 13.75% p.a.',
    formSchema: { steps: ['personal', 'education', 'loan', 'documents', 'review'] },
  },
];

const SEED_LOCATIONS = [
  { pincode: '226001', areaName: 'Hazratganj', city: 'Lucknow', district: 'Lucknow', stateCode: 'UP', stateName: 'Uttar Pradesh' },
  { pincode: '201301', areaName: 'Sector 18', city: 'Noida', district: 'Gautam Buddha Nagar', stateCode: 'UP', stateName: 'Uttar Pradesh' },
  { pincode: '380009', areaName: 'Navrangpura', city: 'Ahmedabad', district: 'Ahmedabad', stateCode: 'GJ', stateName: 'Gujarat' },
  { pincode: '395007', areaName: 'Vesu', city: 'Surat', district: 'Surat', stateCode: 'GJ', stateName: 'Gujarat' },
  { pincode: '400001', areaName: 'Fort', city: 'Mumbai', district: 'Mumbai', stateCode: 'MH', stateName: 'Maharashtra' },
  { pincode: '411001', areaName: 'Shivajinagar', city: 'Pune', district: 'Pune', stateCode: 'MH', stateName: 'Maharashtra' },
  { pincode: '110001', areaName: 'Connaught Place', city: 'New Delhi', district: 'Central Delhi', stateCode: 'DL', stateName: 'Delhi' },
  { pincode: '560001', areaName: 'MG Road', city: 'Bengaluru', district: 'Bengaluru Urban', stateCode: 'KA', stateName: 'Karnataka' },
];

async function main() {
  const cfg = loadServerConfig();
  if (cfg.nodeEnv === 'production') {
    throw new Error('Refusing to run synthetic test seed in production environment');
  }

  await runMigrations(cfg.databaseUrl);
  const prisma = createPrismaClient(cfg.databaseUrl);

  try {
    // 1. Roles & Permissions
    for (const code of USER_ROLES) {
      await prisma.role.upsert({
        where: { code },
        update: {
          name: ROLE_LABELS[code],
          permissions: [...ROLE_PERMISSIONS[code]],
          isSystem: true,
        },
        create: {
          code,
          name: ROLE_LABELS[code],
          permissions: [...ROLE_PERMISSIONS[code]],
          isSystem: true,
        },
      });
    }

    // 2. Loan Products
    for (const product of SEED_PRODUCTS) {
      await prisma.loanProduct.upsert({
        where: { slug: product.slug },
        update: {
          title: product.title,
          minAmountPaise: product.minAmountPaise,
          maxAmountPaise: product.maxAmountPaise,
          minTenureMonths: product.minTenureMonths,
          maxTenureMonths: product.maxTenureMonths,
          rateSummary: product.rateSummary,
          formSchema: product.formSchema,
          isActive: true,
        },
        create: { ...product, isActive: true },
      });
    }

    // 3. Serviceable Locations
    for (const loc of SEED_LOCATIONS) {
      await prisma.location.upsert({
        where: {
          pincode_city_areaName: {
            pincode: loc.pincode,
            city: loc.city,
            areaName: loc.areaName,
          },
        },
        update: { isServiceable: true },
        create: { ...loc, isServiceable: true },
      });
    }

    // 4. System Config (Feature flags & default Allocation policy)
    await prisma.systemConfig.upsert({
      where: { category_key: { category: 'ALLOCATION_POLICY', key: 'default' } },
      update: {},
      create: {
        category: 'ALLOCATION_POLICY',
        key: 'default',
        isEnabled: true,
        value: {
          name: 'Default Fair Distribution',
          strategy: 'ROUND_ROBIN',
          autoAssignEnabled: true,
          respectDailyQuota: true,
          respectRegionScope: true,
          respectProductScope: true,
          skipUnavailableStaff: true,
          allowManualReassign: true,
          businessTimezone: 'Asia/Kolkata',
        },
      },
    });

    const uow = PrismaUnitOfWork(prisma);
    const identityRepo = PrismaIdentityRepository(prisma);
    const leadsRepo = PrismaLeadsRepository(prisma);
    const outboxRepo = PrismaOutboxRepository(prisma);
    const auditRepo = PrismaAuditRepository(prisma);
    const leadsService = LeadsService(uow, leadsRepo, outboxRepo, auditRepo);

    // 5. Synthetic Staff & Sample Customer
    const syntheticStaff = buildSyntheticStaff(4);
    const devPassHash = await hashPassword('SandboxTest!2026');
    let staffCreated = 0;

    for (const st of syntheticStaff) {
      const existing = await identityRepo.findUserByContact('EMAIL', st.email);
      if (!existing) {
        await uow.runInTransaction(async (tx) => {
          await identityRepo.createUser(
            {
              fullName: st.fullName,
              email: st.email,
              mobileE164: st.mobile,
              passwordHash: devPassHash,
              roles: ['STAFF'],
              createStaffProfile: {
                availability: st.availability,
                dailyQuota: st.dailyQuota,
                regionScopes: st.regionScopes,
                productScopes: st.productScopes,
              },
            },
            tx
          );
        });
        staffCreated += 1;
      }
    }

    const sampleCustomerEmail = 'customer.sandbox@sandbox.utkarshfinance.test';
    if (!(await identityRepo.findUserByContact('EMAIL', sampleCustomerEmail))) {
      await uow.runInTransaction(async (tx) => {
        await identityRepo.createUser(
          {
            fullName: 'Rahul Synthetic Applicant',
            email: sampleCustomerEmail,
            mobileE164: '+919800000999',
            passwordHash: devPassHash,
            roles: ['CUSTOMER'],
            createCustomerProfile: true,
          },
          tx
        );
      });
    }

    // 6. Synthetic Leads
    const existingLeadsCount = await prisma.lead.count();
    let leadsCreated = 0;
    if (existingLeadsCount === 0) {
      const batch = buildSyntheticLeadBatch(40, 'SYNTH');
      for (const item of batch) {
        const res = await leadsService.createLead({
          fullName: item.fullName,
          phone: item.mobile,
          email: item.email,
          product: item.productSlug,
          requestedAmountRupees: item.requestedAmountPaise / 100,
          stateCode: item.stateCode,
          city: item.cityName,
          source: item.source,
          sourceExternalId: item.externalId,
          consentContact: true,
          consentMarketing: false,
          requestId: 'synthetic-seed',
          suppressAllocationNotification: true,
        });
        if (!res.deduplicated) leadsCreated += 1;
      }
    }

    console.log(
      JSON.stringify({
        event: 'synthetic_seed_complete',
        label: 'SYNTHETIC_TEST_DATA_ONLY',
        rolesSeeded: USER_ROLES.length,
        productsSeeded: SEED_PRODUCTS.length,
        locationsSeeded: SEED_LOCATIONS.length,
        staffCreated,
        leadsCreated,
      })
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
