import crypto from 'node:crypto';
import type { StaffAvailability } from '@utkarsh/contracts';

export interface SyntheticLeadSeed {
  externalId: string;
  fullName: string;
  mobile: string;
  email: string;
  productSlug: string;
  requestedAmountPaise: number;
  stateCode: string;
  cityName: string;
  source: 'WEBSITE' | 'META_ADS' | 'MANUAL' | 'CSV_IMPORT';
}

export interface SyntheticStaffSeed {
  key: string;
  fullName: string;
  email: string;
  mobile: string;
  availability: StaffAvailability;
  dailyQuota: number;
  regionScopes: string[];
  productScopes: string[];
}

export function buildSyntheticStaff(count = 4): SyntheticStaffSeed[] {
  const templates: SyntheticStaffSeed[] = [
    {
      key: 'staff-a',
      fullName: 'Aarav Test Staff',
      email: 'aarav.staff@sandbox.utkarshfinance.test',
      mobile: '+919000000101',
      availability: 'AVAILABLE',
      dailyQuota: 10,
      regionScopes: ['ALL'],
      productScopes: ['ALL'],
    },
    {
      key: 'staff-b',
      fullName: 'Meera Test Staff',
      email: 'meera.staff@sandbox.utkarshfinance.test',
      mobile: '+919000000102',
      availability: 'AVAILABLE',
      dailyQuota: 10,
      regionScopes: ['ALL'],
      productScopes: ['ALL'],
    },
    {
      key: 'staff-c',
      fullName: 'Rohan Test Staff',
      email: 'rohan.staff@sandbox.utkarshfinance.test',
      mobile: '+919000000103',
      availability: 'AVAILABLE',
      dailyQuota: 10,
      regionScopes: ['ALL'],
      productScopes: ['ALL'],
    },
    {
      key: 'staff-d',
      fullName: 'Diya Test Staff',
      email: 'diya.staff@sandbox.utkarshfinance.test',
      mobile: '+919000000104',
      availability: 'ON_LEAVE',
      dailyQuota: 10,
      regionScopes: ['ALL'],
      productScopes: ['ALL'],
    },
  ];
  return templates.slice(0, count);
}

export function buildSyntheticLeadBatch(count = 40, prefix = 'SYNTH'): SyntheticLeadSeed[] {
  const products = ['msme-loan', 'personal-loan', 'home-loan', 'business-loan'];
  const states = [
    { stateCode: 'GJ', cityName: 'Ahmedabad' },
    { stateCode: 'UP', cityName: 'Mainpuri' },
    { stateCode: 'MH', cityName: 'Pune' },
    { stateCode: 'GJ', cityName: 'Surat' },
  ];
  const results: SyntheticLeadSeed[] = [];
  for (let i = 1; i <= count; i += 1) {
    const num = String(i).padStart(4, '0');
    const loc = states[(i - 1) % states.length]!;
    results.push({
      externalId: `${prefix}-${num}-${crypto.randomBytes(3).toString('hex')}`,
      fullName: `Synthetic Applicant ${num}`,
      mobile: `+9198${String(10000000 + i).slice(-8)}`,
      email: `applicant.${prefix.toLowerCase()}.${num}@sandbox.utkarshfinance.test`,
      productSlug: products[(i - 1) % products.length]!,
      requestedAmountPaise: (2 + (i % 5)) * 100000 * 100,
      stateCode: loc.stateCode,
      cityName: loc.cityName,
      source: i % 2 === 0 ? 'META_ADS' : 'WEBSITE',
    });
  }
  return results;
}
