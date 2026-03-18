import { Router, Response } from 'express';
import { createHmac } from 'crypto';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { encrypt } from '../lib/encryption';
import prisma from '../lib/prisma';
import { env } from '../config/env';

const router = Router();

const IG_SCOPES = [
  'instagram_basic',
  'instagram_content_publish',
  'instagram_manage_insights',
  'pages_show_list',
  'pages_read_engagement',
  'pages_manage_metadata',
  'business_management',
].join(',');

// ─── Helpers ──────────────────────────────────────────────────────────────────

function signState(userId: string): string {
  const mac = createHmac('sha256', env.JWT_SECRET).update(userId).digest('hex');
  // Format: userId.hmac  — both parts base64url-encoded so they survive URL round-trips
  const payload = Buffer.from(userId).toString('base64url');
  return `${payload}.${mac}`;
}

function verifyState(state: string): string | null {
  const dotIdx = state.lastIndexOf('.');
  if (dotIdx === -1) return null;

  const payload = state.slice(0, dotIdx);
  const mac = state.slice(dotIdx + 1);

  let userId: string;
  try {
    userId = Buffer.from(payload, 'base64url').toString('utf8');
  } catch {
    return null;
  }

  const expectedMac = createHmac('sha256', env.JWT_SECRET).update(userId).digest('hex');
  // Constant-time comparison
  if (mac.length !== expectedMac.length) return null;
  let diff = 0;
  for (let i = 0; i < mac.length; i++) {
    diff |= mac.charCodeAt(i) ^ expectedMac.charCodeAt(i);
  }
  return diff === 0 ? userId : null;
}

interface FacebookTokenResponse {
  access_token: string;
  token_type: string;
  expires_in?: number;
}

interface FacebookPage {
  id: string;
  name: string;
  instagram_business_account?: { id: string };
}

interface FacebookPagesResponse {
  data: FacebookPage[];
}

interface IgProfileResponse {
  id: string;
  username: string;
  profile_picture_url?: string;
  followers_count: number;
  follows_count: number;
  media_count: number;
}

// ─── Routes ───────────────────────────────────────────────────────────────────

/**
 * GET /auth/instagram/connect
 * Redirects the authenticated user to Facebook OAuth.
 */
router.get('/instagram/connect', requireAuth, (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const state = signState(userId);

  const redirectUri = `http://localhost:${env.PORT}/auth/instagram/callback`;
  const params = new URLSearchParams({
    client_id: env.FACEBOOK_APP_ID,
    redirect_uri: redirectUri,
    scope: IG_SCOPES,
    response_type: 'code',
    state,
  });

  res.redirect(`https://www.facebook.com/dialog/oauth?${params.toString()}`);
});

/**
 * GET /auth/instagram/callback
 * Handles the OAuth redirect, exchanges code for tokens, and saves the account.
 */
router.get('/instagram/callback', async (req: AuthRequest, res: Response) => {
  const redirectBase = env.FRONTEND_URL.replace(/\/$/, '');

  const { code, state, error: oauthError } = req.query as Record<string, string>;

  if (oauthError) {
    res.redirect(`${redirectBase}/settings?ig_error=${encodeURIComponent(oauthError)}`);
    return;
  }

  if (!state || !code) {
    res.redirect(`${redirectBase}/settings?ig_error=missing_params`);
    return;
  }

  const userId = verifyState(state);
  if (!userId) {
    res.redirect(`${redirectBase}/settings?ig_error=invalid_state`);
    return;
  }

  try {
    const redirectUri = `http://localhost:${env.PORT}/auth/instagram/callback`;

    // 1. Exchange code for short-lived token
    const shortTokenParams = new URLSearchParams({
      client_id: env.FACEBOOK_APP_ID,
      client_secret: env.FACEBOOK_APP_SECRET,
      redirect_uri: redirectUri,
      code,
    });

    const shortTokenRes = await fetch(
      `https://graph.facebook.com/v19.0/oauth/access_token?${shortTokenParams.toString()}`
    );
    if (!shortTokenRes.ok) {
      const body = await shortTokenRes.text();
      throw new Error(`Short token exchange failed: ${body}`);
    }
    const shortToken = (await shortTokenRes.json()) as FacebookTokenResponse;

    // 2. Exchange short-lived token for long-lived token
    const longTokenParams = new URLSearchParams({
      grant_type: 'fb_exchange_token',
      client_id: env.FACEBOOK_APP_ID,
      client_secret: env.FACEBOOK_APP_SECRET,
      fb_exchange_token: shortToken.access_token,
    });

    const longTokenRes = await fetch(
      `https://graph.facebook.com/v19.0/oauth/access_token?${longTokenParams.toString()}`
    );
    if (!longTokenRes.ok) {
      const body = await longTokenRes.text();
      throw new Error(`Long token exchange failed: ${body}`);
    }
    const longToken = (await longTokenRes.json()) as FacebookTokenResponse;
    const expiresIn = longToken.expires_in ?? 60 * 24 * 60 * 60; // default 60 days
    const tokenExpiresAt = new Date(Date.now() + expiresIn * 1000);

    // 3. Get Facebook pages
    const pagesRes = await fetch(
      `https://graph.facebook.com/v19.0/me/accounts?fields=id,name,instagram_business_account&access_token=${longToken.access_token}`
    );
    if (!pagesRes.ok) {
      const body = await pagesRes.text();
      throw new Error(`Failed to fetch pages: ${body}`);
    }
    const pages = (await pagesRes.json()) as FacebookPagesResponse;

    // 4. Find the first page with a connected Instagram business account
    const page = pages.data.find((p) => p.instagram_business_account?.id);
    if (!page || !page.instagram_business_account) {
      throw new Error('No Instagram business account found linked to your Facebook pages');
    }
    const igUserId = page.instagram_business_account.id;

    // 5. Fetch Instagram profile
    const profileParams = new URLSearchParams({
      fields: 'id,username,profile_picture_url,followers_count,follows_count,media_count',
      access_token: longToken.access_token,
    });
    const profileRes = await fetch(
      `https://graph.facebook.com/v19.0/${igUserId}?${profileParams.toString()}`
    );
    if (!profileRes.ok) {
      const body = await profileRes.text();
      throw new Error(`Failed to fetch Instagram profile: ${body}`);
    }
    const profile = (await profileRes.json()) as IgProfileResponse;

    // 6. Encrypt token and upsert account
    const encryptedToken = encrypt(longToken.access_token);

    const accountData = {
      userId,
      username: profile.username,
      profilePicUrl: profile.profile_picture_url ?? null,
      accessToken: encryptedToken,
      tokenExpiresAt,
      followerCount: profile.followers_count ?? 0,
      followingCount: profile.follows_count ?? 0,
      mediaCount: profile.media_count ?? 0,
    };

    const existing = await prisma.instagramAccount.findFirst({
      where: { igUserId },
      select: { id: true },
    });

    if (existing) {
      await prisma.instagramAccount.update({
        where: { id: existing.id },
        data: accountData,
      });
    } else {
      await prisma.instagramAccount.create({
        data: { igUserId, ...accountData },
      });
    }

    res.redirect(`${redirectBase}/settings?ig_connected=true`);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'unknown_error';
    res.redirect(`${redirectBase}/settings?ig_error=${encodeURIComponent(message)}`);
  }
});

export default router;
