import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { store } from '../app/store';
import { APP_ROUTES } from '../constants';
import { ERROR_CODES, getApiErrorMessage, getApiFieldErrors } from '../errors/apiError';
import { validateLoanApplication } from '../schemas';
import App from '../App.jsx';

describe('Public routes, centralized constants, errors & schemas', () => {
  it('renders preserved home page at /', async () => {
    window.history.pushState({}, '', '/');
    render(
      <Provider store={store}>
        <App />
      </Provider>
    );
    expect(await screen.findByRole('heading', { level: 1, name: /Aapki Umeed Ka Finance/i })).toBeInTheDocument();
  });

  it('renders preserved MSME loan product page at /msme-loan', async () => {
    window.history.pushState({}, '', '/msme-loan');
    render(
      <Provider store={store}>
        <App />
      </Provider>
    );
    expect(await screen.findByRole('heading', { level: 1, name: /MSME Loan/i })).toBeInTheDocument();
  });

  it('renders lender disclosures page at /lender-disclosures', async () => {
    window.history.pushState({}, '', '/lender-disclosures');
    render(
      <Provider store={store}>
        <App />
      </Provider>
    );
    expect(await screen.findByRole('heading', { level: 1, name: /Authorized Lender & Role Disclosures/i })).toBeInTheDocument();
  });

  it('renders portal login shell at /auth/login', async () => {
    window.history.pushState({}, '', APP_ROUTES.AUTH.LOGIN);
    render(
      <Provider store={store}>
        <App />
      </Provider>
    );
    expect(await screen.findByRole('heading', { name: /Sign In to Utkarsh Portal/i })).toBeInTheDocument();
  });

  it('maps centralized API errors and validates Zod enquiry schema cleanly', () => {
    const msg = getApiErrorMessage({ status: 429, data: { error: { code: ERROR_CODES.RATE_LIMITED } } });
    expect(msg).toMatch(/too many requests/i);

    const fields = getApiFieldErrors({
      data: { error: { fieldErrors: [{ field: 'phone', message: 'Invalid phone' }] } },
    });
    expect(fields).toEqual({ phone: 'Invalid phone' });

    const invalid = validateLoanApplication({
      fullName: 'A',
      phone: '123',
      email: 'bad',
      city: 'M',
      loanType: '',
      loanAmount: 10,
      employmentType: '',
      termsAccepted: false,
    });
    expect(invalid.isValid).toBe(false);
    expect(invalid.errors.phone).toBeTruthy();
  });
});
