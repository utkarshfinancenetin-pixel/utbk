import { isBadInputError } from '@utkarsh/contracts';
import type { ServerConfig } from '@utkarsh/config';
import type { IdentityService } from '@utkarsh/domain';
import { COOKIE_NAMES, HTTP_STATUS } from '../constants/index.js';
import {
  UnauthenticatedError,
  asyncHandler,
} from '../errors/index.js';
import {
  clearAuthCookies,
  sendSuccess,
  setAccessCookie,
  setAuthCookies,
} from '../middleware/index.js';

export type AuthController = ReturnType<typeof AuthController>;

export function AuthController(
  config: ServerConfig,
  identityService: IdentityService
) {
  return {
    requestOtp: asyncHandler(async (req, res) => {
    const result = await identityService.requestOtp({
      contact: req.body.contact,
      purpose: req.body.purpose,
      requestId: req.requestId,
      ipAddress: req.ip ?? null,
    });
    sendSuccess(req, res, result, HTTP_STATUS.OK);
  }),

    verifyOtp: asyncHandler(async (req, res) => {
    const tokens = await identityService.verifyOtpAndSignIn({
      contact: req.body.contact,
      otp: req.body.otp,
      purpose: req.body.purpose,
      fullName: req.body.fullName,
      requestId: req.requestId,
      ipAddress: req.ip ?? null,
      userAgent: req.get('user-agent') ?? null,
    });
    setAuthCookies(res, config, tokens);
    sendSuccess(req, res, {
      user: tokens.user,
      mfaRequired: tokens.mfaRequired,
      ...(config.nodeEnv === 'test' ? { accessToken: tokens.accessToken } : {}),
    });
  }),

    register: asyncHandler(async (req, res) => {
    const tokens = await identityService.registerCustomerWithPassword({
      fullName: req.body.fullName,
      email: req.body.email,
      mobile: req.body.mobile || undefined,
      password: req.body.password,
      requestId: req.requestId,
      ipAddress: req.ip ?? null,
      userAgent: req.get('user-agent') ?? null,
    });
    setAuthCookies(res, config, tokens);
    sendSuccess(
      req,
      res,
      {
        user: tokens.user,
        mfaRequired: tokens.mfaRequired,
      },
      HTTP_STATUS.CREATED
    );
  }),

    login: asyncHandler(async (req, res) => {
    const tokens = await identityService.loginWithPassword({
      identifier: req.body.identifier,
      password: req.body.password,
      totpCode: req.body.totpCode,
      requestId: req.requestId,
      ipAddress: req.ip ?? null,
      userAgent: req.get('user-agent') ?? null,
    });
    setAuthCookies(res, config, tokens);
    sendSuccess(req, res, {
      user: tokens.user,
      mfaRequired: tokens.mfaRequired,
      ...(config.nodeEnv === 'test' ? { accessToken: tokens.accessToken } : {}),
    });
  }),

    setupMfa: asyncHandler(async (req, res) => {
    const setup = await identityService.setupMfa(req.actor!);
    sendSuccess(req, res, setup, HTTP_STATUS.OK);
  }),

    verifyMfa: asyncHandler(async (req, res) => {
    const result = await identityService.verifyAndActivateMfa({
      actor: req.actor!,
      code: req.body.code,
      requestId: req.requestId,
    });
    setAccessCookie(res, config, result.accessToken);
    sendSuccess(req, res, {
      user: result.user,
      mfaVerified: true,
      ...(config.nodeEnv === 'test' ? { accessToken: result.accessToken } : {}),
    });
  }),

    refresh: asyncHandler(async (req, res) => {
    const refreshToken =
      (req.cookies?.[COOKIE_NAMES.REFRESH] as string | undefined) ||
      (typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '');
    if (!refreshToken) {
      throw UnauthenticatedError('Missing refresh token');
    }
    const tokens = await identityService.refreshSession({
      refreshToken,
      requestId: req.requestId,
      ipAddress: req.ip ?? null,
    });
    setAuthCookies(res, config, tokens);
    sendSuccess(req, res, {
      user: tokens.user,
      mfaRequired: tokens.mfaRequired,
    });
  }),

    logout: asyncHandler(async (req, res) => {
    await identityService.logoutSession(
      req.actor!.sessionId,
      req.actor!.userId,
      req.requestId
    );
    clearAuthCookies(res, config);
    sendSuccess(req, res, { loggedOut: true });
  }),

    logoutAll: asyncHandler(async (req, res) => {
    await identityService.logoutAllSessions(req.actor!.userId, req.requestId);
    clearAuthCookies(res, config);
    sendSuccess(req, res, { loggedOutAll: true });
  }),

    requestRecovery: asyncHandler(async (req, res) => {
    try {
      await identityService.requestOtp({
        contact: req.body.contact,
        purpose: 'RECOVERY',
        requestId: req.requestId,
        ipAddress: req.ip ?? null,
      });
    } catch (err) {
      if (isBadInputError(err)) {
        throw err;
      }
      // Anti-enumeration generic response for unknown/unverified accounts
    }
    sendSuccess(req, res, {
      message: 'If a matching verified account exists, a recovery code has been sent.',
    });
  }),

    confirmRecovery: asyncHandler(async (req, res) => {
    await identityService.confirmPasswordRecovery({
      contact: req.body.contact,
      otp: req.body.otp,
      newPassword: req.body.newPassword,
      requestId: req.requestId,
    });
    sendSuccess(req, res, { recovered: true });
  }),

    acceptInvitation: asyncHandler(async (req, res) => {
    const result = await identityService.acceptStaffInvitation({
      token: req.body.token,
      password: req.body.password,
      requestId: req.requestId,
      ipAddress: req.ip ?? null,
      userAgent: req.get('user-agent') ?? null,
    });
    setAuthCookies(res, config, result);
    sendSuccess(req, res, {
      user: result.user,
      mfaRequired: result.mfaRequired,
      mfaSetup: result.mfaSetup,
    });
  }),

    getMe: asyncHandler(async (req, res) => {
    const me = await identityService.getMe(req.actor!);
    sendSuccess(req, res, me);
  }),

    updateMe: asyncHandler(async (req, res) => {
    const user = await identityService.updateMe(
      req.actor!,
      req.body,
      req.requestId
    );
    sendSuccess(req, res, { user });
  }),

    listSessions: asyncHandler(async (req, res) => {
    const me = await identityService.getMe(req.actor!);
    sendSuccess(req, res, { sessions: me.sessions });
  }),
  };
}
