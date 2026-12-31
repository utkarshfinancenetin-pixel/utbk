import { describe, it, expect } from 'vitest';
import {
  formatInrFromPaise,
  maskEmail,
  maskPhone,
  normalizeIndianPhone,
  rupeesToPaise,
} from '../src/api.js';

describe('@utkarsh/contracts utilities', () => {
  it('normalizes valid Indian phone numbers to E.164', () => {
    expect(normalizeIndianPhone('8273078351')).toBe('+918273078351');
    expect(normalizeIndianPhone('+91 82730-78351')).toBe('+918273078351');
    expect(normalizeIndianPhone('08273078351')).toBe('+918273078351');
    expect(normalizeIndianPhone('12345')).toBeNull();
  });

  it('masks sensitive contact fields cleanly', () => {
    expect(maskPhone('+918273078351')).toBe('+91 ******8351');
    expect(maskEmail('rahul.sharma@example.com')).toBe('ra***@example.com');
  });

  it('handles integer minor-unit money conversion and INR grouping', () => {
    expect(rupeesToPaise(500000)).toBe(50000000);
    expect(formatInrFromPaise(50000000)).toBe('₹5,00,000');
  });
});
