import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { ErrorState, FormField } from '@utkarsh/ui';
import {
  useAcceptInvitationMutation,
  useConfirmRecoveryMutation,
  useLoginWithPasswordMutation,
  useRegisterCustomerMutation,
  useRequestOtpMutation,
  useRequestRecoveryMutation,
  useVerifyOtpMutation,
} from '../../api/baseApi';
import { APP_ROUTES, PORTAL_ROLE_GROUPS } from '../../constants';
import { getApiErrorMessage } from '../../errors/apiError';

function resolveHomeForRoles(roles = [], postLoginRoute = null) {
  if (postLoginRoute) {
    return postLoginRoute;
  }
  if (roles.some((r) => PORTAL_ROLE_GROUPS.ADMIN.includes(r))) {
    return APP_ROUTES.ADMIN.DASHBOARD;
  }
  if (roles.some((r) => PORTAL_ROLE_GROUPS.STAFF.includes(r))) {
    return APP_ROUTES.STAFF.DASHBOARD;
  }
  return APP_ROUTES.CUSTOMER.DASHBOARD;
}

export function LoginPage({
  postLoginRoute = null,
  portalTitle = 'Utkarsh Portal',
  variant = 'customer',
} = {}) {
  const isInternal = variant === 'staff' || variant === 'admin';
  const navigate = useNavigate();
  const [mode, setMode] = useState('password');
  const [contact, setContact] = useState('');
  const [otp, setOtp] = useState('');
  const [fullName, setFullName] = useState('');
  const [otpRequestedInfo, setOtpRequestedInfo] = useState(null);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [requestOtp, { isLoading: requestingOtp }] = useRequestOtpMutation();
  const [verifyOtp, { isLoading: verifyingOtp }] = useVerifyOtpMutation();
  const [loginWithPassword, { isLoading: loggingIn }] = useLoginWithPasswordMutation();

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      const res = await requestOtp({ contact, purpose: 'LOGIN' }).unwrap();
      setOtpRequestedInfo(res.data);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Unable to send OTP right now'));
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      const res = await verifyOtp({
        contact,
        otp,
        purpose: 'LOGIN',
        ...(fullName.trim() ? { fullName: fullName.trim() } : {}),
      }).unwrap();
      navigate(resolveHomeForRoles(res.data.user.roles, postLoginRoute), { replace: true });
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Invalid verification code'));
    }
  };

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      const res = await loginWithPassword({
        identifier,
        password,
      }).unwrap();

      navigate(resolveHomeForRoles(res.data.user.roles, postLoginRoute), { replace: true });
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Invalid credentials'));
    }
  };

  const chipLabel =
    variant === 'admin'
      ? 'Admin Access'
      : variant === 'staff'
        ? 'Employee Access'
        : 'Customer Sign In';

  const subtitleText =
    variant === 'admin'
      ? 'Sign in with your administrator email and password.'
      : variant === 'staff'
        ? 'Sign in with your official work email and password to open your daily workspace.'
        : 'Sign in with your email, mobile & password, or verify with an email one-time code.';

  const ctaClass =
    variant === 'admin'
      ? 'btn uf-auth-cta-admin w-full'
      : variant === 'staff'
        ? 'btn uf-auth-cta-staff w-full'
        : 'btn btn-secondary w-full';

  return (
    <div className="uf-auth-card">
      <span className={`uf-auth-chip uf-auth-chip-${variant}`}>
        {isInternal ? <ShieldCheck size={12} /> : <Mail size={12} />} {chipLabel}
      </span>
      <h2 style={{ color: 'var(--uf-navy)', fontSize: 28, fontFamily: "'Manrope', 'Inter', sans-serif", fontWeight: 800, letterSpacing: '-0.02em', marginBottom: 6 }}>
        Sign In to {portalTitle}
      </h2>
      <p style={{ fontSize: 14, color: 'var(--uf-muted)', lineHeight: 1.55, marginBottom: 22 }}>
        {subtitleText}
      </p>

      {!isInternal && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 6,
            padding: 4,
            background: 'var(--uf-surface-subtle)',
            borderRadius: 'var(--uf-radius-md)',
            border: '1px solid var(--uf-border)',
            marginBottom: 22,
          }}
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'password'}
            onClick={() => { setMode('password'); setErrorMsg(''); }}
            className={`btn btn-sm ${mode === 'password' ? 'btn-primary' : ''}`}
            style={mode === 'password' ? {} : { background: 'transparent', color: 'var(--uf-muted)', border: 'none' }}
          >
            <Lock size={14} /> Password
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'otp'}
            onClick={() => { setMode('otp'); setErrorMsg(''); }}
            className={`btn btn-sm ${mode === 'otp' ? 'btn-primary' : ''}`}
            style={mode === 'otp' ? {} : { background: 'transparent', color: 'var(--uf-muted)', border: 'none' }}
          >
            <Mail size={14} /> Email OTP
          </button>
        </div>
      )}

      {errorMsg && <div className="mb-4"><ErrorState title="Sign in failed" message={errorMsg} /></div>}

      {!isInternal && mode === 'otp' ? (
        !otpRequestedInfo ? (
          <form onSubmit={handleRequestOtp}>
            <FormField
              id="otpContact"
              label="Email Address"
              required
              hint="We will send a 6-digit one-time verification code to your email."
            >
              <input
                id="otpContact"
                type="email"
                className="form-input"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="name@example.com"
                required
              />
            </FormField>
            <button type="submit" disabled={requestingOtp} className="btn btn-secondary w-full">
              {requestingOtp ? 'Sending Code...' : 'Send Email OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp}>
            <div className="uf-banner-compliance mb-4">
              Verification code sent to <strong>{otpRequestedInfo.maskedTarget}</strong> (expires in{' '}
              {Math.round(otpRequestedInfo.expiresInSeconds / 60)} mins).
            </div>
            <FormField id="otpInput" label="6-Digit Verification Code" required>
              <input
                id="otpInput"
                type="text"
                inputMode="numeric"
                maxLength={6}
                className="form-input uf-tabular"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="6-digit OTP"
                required
              />
            </FormField>
            <FormField id="fullNameOpt" label="Full Name (for first-time applicants)">
              <input
                id="fullNameOpt"
                type="text"
                className="form-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Optional if already registered"
              />
            </FormField>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={() => { setOtpRequestedInfo(null); setOtp(''); }}
                className="btn btn-outline"
              >
                Change Contact
              </button>
              <button type="submit" disabled={verifyingOtp} className="btn btn-secondary" style={{ flex: 1 }}>
                {verifyingOtp ? 'Verifying...' : 'Verify & Sign In'}
              </button>
            </div>
          </form>
        )
      ) : (
        <form onSubmit={handlePasswordLogin}>
          <FormField id="loginIdentifier" label={isInternal ? 'Work Email' : 'Email or Mobile'} required>
            <input
              id="loginIdentifier"
              type="text"
              className="form-input"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={isInternal ? 'name@utkarshfinance.net' : 'you@example.com'}
              required
            />
          </FormField>
          <FormField id="loginPassword" label="Password" required>
            <input
              id="loginPassword"
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
            />
          </FormField>
          <button type="submit" disabled={loggingIn} className={ctaClass}>
            {loggingIn
              ? 'Signing In...'
              : variant === 'admin'
                ? 'Sign In to Command Center'
                : variant === 'staff'
                  ? 'Sign In to Staff Workspace'
                  : 'Sign In'}
          </button>
        </form>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 22, paddingTop: 16, borderTop: '1px solid var(--uf-border)', fontSize: 13 }}>
        {isInternal ? (
          <Link to="/auth/accept-invite">Accept Staff Invite</Link>
        ) : (
          <Link to="/auth/register">Create Customer Account</Link>
        )}
        <Link to="/auth/recover">Forgot Password?</Link>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: '', email: '', mobile: '', password: '' });
  const [errorMsg, setErrorMsg] = useState('');
  const [registerCustomer, { isLoading }] = useRegisterCustomerMutation();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      const res = await registerCustomer(form).unwrap();
      navigate(resolveHomeForRoles(res.data.user.roles), { replace: true });
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Unable to register account'));
    }
  };

  return (
    <div className="uf-card" style={{ padding: 28 }}>
      <h2 style={{ color: 'var(--uf-navy)', fontSize: 24, marginBottom: 4 }}>Customer Registration</h2>
      <p style={{ fontSize: 13.5, color: 'var(--uf-muted)', marginBottom: 18 }}>
        Create your applicant account to save drafts and track loan progress securely.
      </p>
      {errorMsg && <div className="mb-4"><ErrorState title="Registration error" message={errorMsg} /></div>}
      <form onSubmit={handleSubmit}>
        <FormField id="regName" label="Full Name" required>
          <input id="regName" className="form-input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
        </FormField>
        <FormField id="regEmail" label="Email Address" required>
          <input id="regEmail" type="email" className="form-input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        </FormField>
        <FormField id="regMobile" label="Mobile Number (10 digits)">
          <input id="regMobile" type="tel" maxLength={10} className="form-input uf-tabular" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, '') })} />
        </FormField>
        <FormField id="regPassword" label="Password (min 8 characters)" required>
          <input id="regPassword" type="password" minLength={8} className="form-input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
        </FormField>
        <button type="submit" disabled={isLoading} className="btn btn-secondary w-full">
          {isLoading ? 'Creating Account...' : 'Create Customer Account'}
        </button>
      </form>
      <div style={{ textAlign: 'center', marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--uf-border)', fontSize: 13 }}>
        Already registered? <Link to="/auth/login">Sign In</Link>
      </div>
    </div>
  );
}

export function RecoverPage() {
  const [contact, setContact] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [requested, setRequested] = useState(false);
  const [done, setDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [requestRecovery, { isLoading: requesting }] = useRequestRecoveryMutation();
  const [confirmRecovery, { isLoading: confirming }] = useConfirmRecoveryMutation();

  const handleRequest = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      await requestRecovery({ contact }).unwrap();
      setRequested(true);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Unable to process recovery request'));
    }
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      await confirmRecovery({ contact, otp, newPassword }).unwrap();
      setDone(true);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Invalid recovery code'));
    }
  };

  if (done) {
    return (
      <div className="uf-card" style={{ textAlign: 'center', padding: 28 }}>
        <CheckCircle2 size={32} style={{ color: 'var(--uf-success-fg)', margin: '0 auto 12px' }} />
        <h2 style={{ color: 'var(--uf-navy)', fontSize: 22 }}>Password Updated</h2>
        <p style={{ fontSize: 14 }}>All prior sessions have been signed out for security. You can sign in now.</p>
        <Link to="/auth/login" className="btn btn-secondary">Go to Sign In</Link>
      </div>
    );
  }

  return (
    <div className="uf-card" style={{ padding: 28 }}>
      <h2 style={{ color: 'var(--uf-navy)', fontSize: 24, display: 'flex', alignItems: 'center', gap: 8 }}>
        <KeyRound size={20} style={{ color: 'var(--uf-blue)' }} /> Recover Account
      </h2>
      {errorMsg && <div className="mb-4"><ErrorState title="Recovery failed" message={errorMsg} /></div>}
      {!requested ? (
        <form onSubmit={handleRequest}>
          <FormField
            id="recContact"
            label="Registered Email Address"
            required
            hint="A 6-digit password reset code will be sent to your registered email."
          >
            <input
              id="recContact"
              type="email"
              className="form-input"
              placeholder="name@example.com"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              required
            />
          </FormField>
          <button type="submit" disabled={requesting} className="btn btn-secondary w-full">
            {requesting ? 'Sending Code...' : 'Send Recovery Code to Email'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleConfirm}>
          <div className="uf-banner-compliance mb-4">
            If an account exists for <strong>{contact}</strong>, a 6-digit reset code has been sent to that email.
          </div>
          <FormField id="recOtp" label="6-Digit Email Code" required>
            <input id="recOtp" className="form-input uf-tabular" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} required />
          </FormField>
          <FormField id="recPw" label="New Password (min 8 chars)" required>
            <input id="recPw" type="password" minLength={8} className="form-input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
          </FormField>
          <button type="submit" disabled={confirming} className="btn btn-secondary w-full">
            {confirming ? 'Updating...' : 'Reset Password'}
          </button>
        </form>
      )}
      <div style={{ textAlign: 'center', marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--uf-border)', fontSize: 13 }}>
        <Link to="/auth/login">Back to Sign In</Link>
      </div>
    </div>
  );
}

export function AcceptInvitePage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [token, setToken] = useState(params.get('token') || '');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [acceptInvite, { isLoading }] = useAcceptInvitationMutation();

  const handleAccept = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      const res = await acceptInvite({ token, password }).unwrap();
      navigate(resolveHomeForRoles(res.data.user.roles), { replace: true });
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Unable to accept invitation'));
    }
  };

  return (
    <div className="uf-card" style={{ padding: 28 }}>
      <h2 style={{ color: 'var(--uf-navy)', fontSize: 22, display: 'flex', alignItems: 'center', gap: 8 }}>
        <Mail size={20} style={{ color: 'var(--uf-blue)' }} /> Staff Invitation Activation
      </h2>
      <p style={{ color: 'var(--uf-muted)', fontSize: 13, marginTop: 4, marginBottom: 16 }}>
        Staff accounts are invite-only. Enter the invite code provided by your Admin to activate your account and sign in.
      </p>
      {errorMsg && <div className="mb-4"><ErrorState title="Activation failed" message={errorMsg} /></div>}

      <form onSubmit={handleAccept}>
        <FormField id="invToken" label="Invite Code / Token" required>
          <input id="invToken" className="form-input" placeholder="Paste the invite code from your Admin" value={token} onChange={(e) => setToken(e.target.value)} required />
        </FormField>
        <FormField id="invPw" label="Set Strong Password (min 10 chars)" required>
          <input id="invPw" type="password" minLength={10} className="form-input" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </FormField>
        <button type="submit" disabled={isLoading} className="btn btn-secondary w-full">
          {isLoading ? 'Activating...' : 'Activate Account & Sign In'}
        </button>
      </form>
    </div>
  );
}
