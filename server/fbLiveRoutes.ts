import crypto from 'node:crypto';
import express, { type Express, type Request, type Response } from 'express';
import {
  FB_SESSION_COOKIE_NAME,
  FB_STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteOAuthAccount,
  deletePageSecret,
  getOAuthAccount,
  getPageSecret,
  getRedirectUri,
  isAllowedRequestOrigin,
  isFfmpegAvailable,
  isPersistentVaultKeyConfigured,
  isValidStreamKey,
  listActiveStreamSummariesForAdmin,
  listAllConnectedPageSecrets,
  listPageSecretsForOwner,
  listPublicLiveBroadcasts,
  maskStreamKey,
  parseCookies,
  pushChunkToRelaySession,
  recordPublicViewerHeartbeat,
  renderOAuthCallbackHtml,
  resolvePublicHlsFile,
  saveOAuthAccount,
  savePageSecret,
  startFfmpegRelaySession,
  stopFfmpegRelaySession,
  getRelaySessionHealth,
  validateRtmpsUrl,
  type FbProviderMode,
} from './fbLiveHelpers.ts';

export interface VerifiedUser {
  uid: string;
  email?: string;
  emailVerified: boolean;
  name?: string;
}

const ADMIN_EMAILS = new Set(['abuahmadpos@gmail.com', 'mbabayos@gmail.com']);
const META_GRAPH_VERSION = 'v21.0';
const META_GRAPH_BASE = `https://graph.facebook.com/${META_GRAPH_VERSION}`;
const META_OAUTH_SCOPES = [
  'public_profile',
  'pages_show_list',
  'pages_read_engagement',
  'pages_manage_posts',
].join(',');

const STATE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

function isMetaOAuthConfigured(): boolean {
  return Boolean(process.env['META_APP_ID']?.trim() && process.env['META_APP_SECRET']?.trim());
}

function getConfiguredThirdPartyProvider(): { id: FbProviderMode; name: string; configured: boolean } | null {
  const raw = (process.env['STREAMING_PROVIDER'] || '').trim().toLowerCase();
  const hasCreds = Boolean(
    process.env['STREAMING_PROVIDER_CLIENT_ID']?.trim() &&
    process.env['STREAMING_PROVIDER_CLIENT_SECRET']?.trim(),
  );
  const p = raw || (hasCreds ? 'restream' : '');
  if (!p) return null;
  if (p === 'restream') return { id: 'restream', name: 'Restream', configured: hasCreds };
  if (p === 'castr') return { id: 'castr', name: 'Castr', configured: hasCreds };
  if (p === 'streamshark') return { id: 'streamshark', name: 'StreamShark', configured: hasCreds };
  return null;
}

function isRestreamOAuthConfigured(): boolean {
  const tp = getConfiguredThirdPartyProvider();
  return Boolean(tp?.id === 'restream' && tp.configured);
}

function getActiveOAuthProvider(): { id: FbProviderMode; name: string } | null {
  if (isRestreamOAuthConfigured()) return { id: 'restream', name: 'Restream' };
  if (isMetaOAuthConfigured()) return { id: 'meta_oauth', name: 'Meta Facebook OAuth' };
  return null;
}

async function syncRestreamChannels(ownerUid: string, accessToken: string): Promise<number> {
  const nowIso = new Date().toISOString();
  const [keyResp, channelsResp] = await Promise.all([
    fetch('https://api.restream.io/v2/user/streamKey', {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
    }),
    fetch('https://api.restream.io/v2/user/channels', {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
    }),
  ]);
  const keyJson = (await keyResp.json().catch(() => ({}))) as { streamKey?: string };
  const channelsJson = (await channelsResp.json().catch(() => ({}))) as {
    channels?: { id?: number; displayName?: string; channelUrl?: string; platformId?: number }[];
  };
  const restreamKey = keyJson.streamKey?.trim();
  if (!keyResp.ok || !restreamKey) {
    throw new Error('Could not retrieve Restream ingest stream key.');
  }
  const channels = Array.isArray(channelsJson.channels) ? channelsJson.channels : [];
  let saved = 0;

  // Save a primary Restream multistream destination (pushes to all enabled Facebook Pages in Restream)
  const mainId = `restream_${ownerUid.slice(0, 12)}_main`;
  savePageSecret({
    pageId: mainId,
    ownerUid,
    connectionType: 'restream',
    pageName: channels.length > 0 ? `Restream (${channels.length} channel${channels.length > 1 ? 's' : ''})` : 'Restream Multistream',
    pageUsername: 'restream',
    pageCategory: 'Multistream Provider',
    rtmpsUrl: 'rtmp://live.restream.io/live/',
    streamKey: restreamKey,
    keyMask: maskStreamKey(restreamKey),
    lastConnectedAt: nowIso,
  });
  saved += 1;
  return saved;
}

function isAdminUser(user: VerifiedUser): boolean {
  return Boolean(user.emailVerified && user.email && ADMIN_EMAILS.has(user.email.toLowerCase()));
}

function isValidSafeId(value: string): boolean {
  return /^[a-zA-Z0-9_-]{3,128}$/.test(value);
}

// Per-session live Meta Video IDs kept in memory so we can fetch live comments/viewers & end cleanly
const metaLiveVideoMap = new Map<string, { ownerUid: string; items: { pageId: string; videoId: string; permalinkUrl?: string }[] }>();

const ALLOWED_FB_HOSTS = new Set([
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'web.facebook.com',
  'fb.watch',
]);

function sanitizeFacebookUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  let candidate = String(raw).trim();
  if (!candidate) return null;
  if (candidate.startsWith('/')) {
    candidate = `https://www.facebook.com${candidate}`;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_FB_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function buildFacebookPageLiveUrl(pageUsername?: string, fbPageId?: string): string | null {
  const raw = String(pageUsername || '').trim();
  if (raw) {
    if (raw.startsWith('https://') || raw.startsWith('http://')) {
      const safe = sanitizeFacebookUrl(raw.replace(/^http:\/\//i, 'https://'));
      if (safe) {
        try {
          const parsed = new URL(safe);
          if (parsed.pathname.includes('profile.php')) return safe;
          const trimmedPath = parsed.pathname.replace(/\/+$/, '');
          if (trimmedPath.endsWith('/live')) return safe;
          return `${parsed.origin}${trimmedPath}/live`;
        } catch {
          return safe;
        }
      }
    } else {
      const handle = raw.replace(/^@+/, '').replace(/^\/+|\/+$/g, '');
      if (/^[a-zA-Z0-9._-]{2,100}$/.test(handle)) {
        return `https://www.facebook.com/${encodeURIComponent(handle)}/live`;
      }
    }
  }
  if (fbPageId && /^\d{5,30}$/.test(fbPageId)) {
    return `https://www.facebook.com/${encodeURIComponent(fbPageId)}/live`;
  }
  return null;
}

function isSpecificFacebookVideoUrl(fbUrl: string): boolean {
  try {
    const parsed = new URL(fbUrl);
    const host = parsed.hostname.toLowerCase();
    if (host === 'fb.watch') return parsed.pathname.length > 2;
    const p = parsed.pathname.toLowerCase();
    return (
      p.includes('/videos/') ||
      p.includes('/watch') ||
      p.includes('/reel/') ||
      p.includes('/share/v/') ||
      p.includes('/share/r/')
    );
  } catch {
    return false;
  }
}

function buildFacebookEmbedUrl(fbUrl: string): string | null {
  if (!isSpecificFacebookVideoUrl(fbUrl)) return null;
  return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(fbUrl)}&show_text=false&autoplay=true&mute=false`;
}

interface DirectFbLiveItem {
  sessionId: string;
  source: 'facebook_page';
  fbPageId: string;
  pageKey: string;
  title: string;
  description: string;
  ownerName: string;
  pageNames: string[];
  pagePhotoUrl: string | null;
  orientation: 'landscape' | 'portrait';
  quality: string;
  uptimeSeconds: number;
  viewerCount: number;
  fbVideoUrl: string;
  embedUrl: string;
  hlsReady: boolean;
  status: string;
}

const DIRECT_LIVE_CACHE_TTL_MS = 15_000;
let directLiveCache: { fetchedAt: number; items: DirectFbLiveItem[] } = {
  fetchedAt: 0,
  items: [],
};
let directLiveInFlight: Promise<DirectFbLiveItem[]> | null = null;

function hashPublicChannelId(pageId: string): string {
  return `ch_${crypto.createHash('sha256').update(pageId, 'utf8').digest('hex').slice(0, 12)}`;
}

async function fetchConnectedPageDirectLives(): Promise<DirectFbLiveItem[]> {
  const now = Date.now();
  if (now - directLiveCache.fetchedAt < DIRECT_LIVE_CACHE_TTL_MS) {
    return directLiveCache.items;
  }
  if (directLiveInFlight) {
    return directLiveInFlight;
  }

  directLiveInFlight = (async () => {
    const pages = listAllConnectedPageSecrets().filter(
      (p) => p.connectionType === 'meta_oauth' && p.fbPageId && p.pageAccessToken,
    );
    const results: DirectFbLiveItem[] = [];
    const seenVideoIds = new Set<string>();

    await Promise.all(
      pages.slice(0, 15).map(async (page) => {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 5000);
          const url =
            `${META_GRAPH_BASE}/${encodeURIComponent(page.fbPageId!)}/live_videos` +
            `?fields=id,title,description,permalink_url,live_views,creation_time,broadcast_start_time,status&limit=5` +
            `&access_token=${encodeURIComponent(page.pageAccessToken!)}`;
          const resp = await fetch(url, { signal: controller.signal });
          clearTimeout(timer);
          if (!resp.ok) return;

          const json = (await resp.json()) as {
            data?: {
              id?: string;
              title?: string;
              description?: string;
              permalink_url?: string;
              live_views?: number;
              creation_time?: string;
              broadcast_start_time?: string;
              status?: string;
            }[];
          };

          for (const item of json.data || []) {
            if (!item.id || seenVideoIds.has(item.id)) continue;
            if (String(item.status || '').toUpperCase() !== 'LIVE') continue;

            const safePermalink =
              sanitizeFacebookUrl(item.permalink_url) ||
              `https://www.facebook.com/${encodeURIComponent(page.fbPageId!)}/videos/${encodeURIComponent(item.id)}/`;
            const startedMs = Date.parse(item.broadcast_start_time || item.creation_time || '');
            const uptimeSeconds = Number.isFinite(startedMs)
              ? Math.max(0, Math.floor((Date.now() - startedMs) / 1000))
              : 0;

            seenVideoIds.add(item.id);
            results.push({
              sessionId: `fbpage_${item.id.replace(/[^a-zA-Z0-9_-]/g, '')}`,
              source: 'facebook_page',
              fbPageId: page.fbPageId!,
              pageKey: hashPublicChannelId(page.pageId),
              title: (item.title || `${page.pageName} Live`).slice(0, 160),
              description: (item.description || '').slice(0, 600),
              ownerName: page.pageName,
              pageNames: [page.pageName],
              pagePhotoUrl: page.photoUrl || null,
              orientation: 'landscape',
              quality: 'FB LIVE',
              uptimeSeconds,
              viewerCount: typeof item.live_views === 'number' ? item.live_views : 0,
              fbVideoUrl: safePermalink,
              embedUrl: buildFacebookEmbedUrl(safePermalink) || `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(safePermalink)}&show_text=false&autoplay=true&mute=false`,
              hlsReady: false,
              status: 'live',
            });
          }
        } catch {
          // Skip transient Graph API errors for individual pages
        }
      }),
    );

    directLiveCache = { fetchedAt: Date.now(), items: results };
    directLiveInFlight = null;
    return results;
  })();

  return directLiveInFlight;
}

export function registerFacebookLiveRoutes(
  app: Express,
  verifyBearerUser: (req: Request, res: Response, requireVerified?: boolean) => Promise<VerifiedUser | null>,
): void {
  // 1. Non-secret capability & provider report (drives honest UI status)
  app.get('/api/fb-live/config', (_req, res) => {
    const metaReady = isMetaOAuthConfigured();
    const restreamReady = isRestreamOAuthConfigured();
    const thirdParty = getConfiguredThirdPartyProvider();
    const activeOAuth = getActiveOAuthProvider();
    const ffmpegReady = isFfmpegAvailable();

    res.json({
      directRtmpsEnabled: ffmpegReady,
      ffmpegAvailable: ffmpegReady,
      metaOAuthConfigured: metaReady,
      restreamOAuthConfigured: restreamReady,
      activeOAuthProvider: activeOAuth?.id || null,
      activeOAuthProviderName: activeOAuth?.name || null,
      persistentVaultKeyConfigured: isPersistentVaultKeyConfigured(),
      redirectUri: getRedirectUri('/auth/callback'),
      webhookPath: '/api/fb-live/webhook',
      requiredMetaPermissions: [
        'public_profile',
        'pages_show_list',
        'pages_read_engagement',
        'pages_manage_posts',
      ],
      thirdPartyProvider: thirdParty,
      supportedProviders: [
        {
          id: 'direct_rtmps',
          name: 'Direct Facebook Live Producer (RTMPS)',
          availableNow: ffmpegReady,
          requiresAppReview: false,
          requiresPaidPlan: false,
          summary: 'Works immediately with zero Meta Developer App review. Paste your Page RTMPS server URL and stream key securely (encrypted on server).',
        },
        {
          id: 'meta_oauth',
          name: 'Official Meta Graph API OAuth 2.0',
          availableNow: metaReady,
          requiresAppReview: true,
          requiresPaidPlan: false,
          summary: 'Automatic Facebook account login, managed Page picker, live viewer counts & live comments. Requires META_APP_ID, META_APP_SECRET & Meta App Review.',
        },
        {
          id: 'restream',
          name: 'Restream (Multistream Provider)',
          availableNow: Boolean(thirdParty?.id === 'restream' && thirdParty.configured),
          requiresAppReview: false,
          requiresPaidPlan: true,
          summary: 'Holds its own approved Meta integration. Supports multistream RTMPS ingest and commercial API partnership for multi-tenant OAuth.',
        },
        {
          id: 'castr',
          name: 'Castr (White-Label / Agency Streaming)',
          availableNow: Boolean(thirdParty?.id === 'castr' && thirdParty.configured),
          requiresAppReview: false,
          requiresPaidPlan: true,
          summary: 'Pre-approved Facebook Page OAuth inside higher-tier agency/white-label plans (paid subscription required).',
        },
        {
          id: 'streamshark',
          name: 'StreamShark (Enterprise VMS)',
          availableNow: Boolean(thirdParty?.id === 'streamshark' && thirdParty.configured),
          requiresAppReview: false,
          requiresPaidPlan: true,
          summary: 'Enterprise white-label video platform with delegated Facebook Page publishing (enterprise contract required).',
        },
      ],
    });
  });

  // 2. Generate official OAuth popup authorize URL (automatically selects configured Restream or Meta OAuth)
  app.get('/api/fb-live/auth/url', async (req, res) => {
    const user = await verifyBearerUser(req, res, true);
    if (!user) return;

    const requested = typeof req.query['provider'] === 'string' ? req.query['provider'].trim().toLowerCase() : '';
    const active =
      requested === 'restream' && isRestreamOAuthConfigured()
        ? { id: 'restream' as const, name: 'Restream' }
        : requested === 'meta_oauth' && isMetaOAuthConfigured()
          ? { id: 'meta_oauth' as const, name: 'Meta Facebook OAuth' }
          : getActiveOAuthProvider();

    if (!active) {
      res.status(503).json({
        configured: false,
        error: 'No OAuth streaming provider keys are set yet. Add Restream credentials (STREAMING_PROVIDER_CLIENT_ID & STREAMING_PROVIDER_CLIENT_SECRET) or Meta credentials (META_APP_ID & META_APP_SECRET) in Settings > Secrets, or use Direct RTMPS Stream Key mode immediately.',
      });
      return;
    }

    const { state, nonce } = createOAuthState(user.uid, active.id);
    res.cookie(FB_STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_OPTIONS,
      maxAge: 10 * 60 * 1000,
    });

    if (active.id === 'restream') {
      const clientId = process.env['STREAMING_PROVIDER_CLIENT_ID']!.trim();
      const params = new URLSearchParams({
        response_type: 'code',
        client_id: clientId,
        redirect_uri: getRedirectUri('/auth/callback'),
        state,
      });
      res.json({
        configured: true,
        provider: 'restream',
        url: `https://api.restream.io/login?${params.toString()}`,
      });
      return;
    }

    const appId = process.env['META_APP_ID']!.trim();
    const params = new URLSearchParams({
      client_id: appId,
      redirect_uri: getRedirectUri('/auth/callback'),
      state,
      scope: META_OAUTH_SCOPES,
      response_type: 'code',
      auth_type: 'rerequest',
    });

    res.json({
      configured: true,
      provider: 'meta_oauth',
      url: `https://www.facebook.com/${META_GRAPH_VERSION}/dialog/oauth?${params.toString()}`,
    });
  });

  // 3. OAuth callback handler (handles both with and without trailing slash)
  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const errorDesc = typeof req.query['error_description'] === 'string' ? req.query['error_description'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const cookies = parseCookies(req.headers.cookie);
    const stateNonce = cookies[FB_STATE_COOKIE_NAME];

    res.clearCookie(FB_STATE_COOKIE_NAME, STATE_COOKIE_OPTIONS);

    const stateData = consumeOAuthState(state, stateNonce);
    if (error || !code || !stateData) {
      res.status(400).type('html').send(
        renderOAuthCallbackHtml(false, errorDesc || error || 'Invalid or expired OAuth verification state.'),
      );
      return;
    }

    const redirectUri = getRedirectUri('/auth/callback');

    if (stateData.provider === 'restream') {
      if (!isRestreamOAuthConfigured()) {
        res.status(500).type('html').send(renderOAuthCallbackHtml(false, 'Restream credentials are not configured.'));
        return;
      }
      try {
        const clientId = process.env['STREAMING_PROVIDER_CLIENT_ID']!.trim();
        const clientSecret = process.env['STREAMING_PROVIDER_CLIENT_SECRET']!.trim();
        const basicAuth = Buffer.from(`${clientId}:${clientSecret}`, 'utf8').toString('base64');

        const tokenResp = await fetch('https://api.restream.io/oauth/token', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${basicAuth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'application/json',
          },
          body: new URLSearchParams({
            grant_type: 'authorization_code',
            redirect_uri: redirectUri,
            code,
          }),
        });
        const tokenJson = (await tokenResp.json()) as {
          access_token?: string;
          refresh_token?: string;
          expires_in?: number;
          error?: string;
        };
        if (!tokenResp.ok || !tokenJson.access_token) {
          throw new Error(tokenJson.error || 'Restream token exchange failed.');
        }

        const profileResp = await fetch('https://api.restream.io/v2/user/profile', {
          headers: { Authorization: `Bearer ${tokenJson.access_token}`, Accept: 'application/json' },
        });
        const profileJson = (await profileResp.json().catch(() => ({}))) as {
          id?: number | string;
          username?: string;
          email?: string;
        };

        const nowIso = new Date().toISOString();
        const expiresAtIso = new Date(Date.now() + (tokenJson.expires_in || 3600) * 1000).toISOString();

        saveOAuthAccount({
          ownerUid: stateData.ownerUid,
          provider: 'restream',
          accountId: String(profileJson.id || 'restream'),
          accountName: profileJson.username || profileJson.email || 'Restream Account',
          accessToken: tokenJson.access_token,
          refreshToken: tokenJson.refresh_token,
          grantedScopes: ['profile.read', 'channels.read', 'stream.read'],
          connectedAt: nowIso,
          expiresAt: expiresAtIso,
        });

        await syncRestreamChannels(stateData.ownerUid, tokenJson.access_token);

        const sid = crypto.randomBytes(24).toString('hex');
        res.cookie(FB_SESSION_COOKIE_NAME, sid, {
          ...BASE_COOKIE_OPTIONS,
          maxAge: 7 * 24 * 60 * 60 * 1000,
        });
        res.type('html').send(renderOAuthCallbackHtml(true));
      } catch (err) {
        console.error('[fb-live] Restream OAuth callback error:', err);
        const msg = err instanceof Error ? err.message : 'Restream connection failed';
        res.status(500).type('html').send(renderOAuthCallbackHtml(false, msg));
      }
      return;
    }

    if (!isMetaOAuthConfigured()) {
      res.status(500).type('html').send(renderOAuthCallbackHtml(false, 'Meta App credentials are not configured.'));
      return;
    }

    try {
      const appId = process.env['META_APP_ID']!.trim();
      const appSecret = process.env['META_APP_SECRET']!.trim();

      // Exchange code for short-lived user access token
      const tokenParams = new URLSearchParams({
        client_id: appId,
        redirect_uri: redirectUri,
        client_secret: appSecret,
        code,
      });
      const tokenResp = await fetch(`${META_GRAPH_BASE}/oauth/access_token?${tokenParams.toString()}`);
      const tokenJson = (await tokenResp.json()) as {
        access_token?: string;
        expires_in?: number;
        error?: { message?: string };
      };
      if (!tokenResp.ok || !tokenJson.access_token) {
        throw new Error(tokenJson.error?.message || 'Facebook token exchange failed.');
      }

      // Exchange for long-lived user token (60 days)
      let userToken = tokenJson.access_token;
      let expiresInSec = tokenJson.expires_in || 3600;
      const llParams = new URLSearchParams({
        grant_type: 'fb_exchange_token',
        client_id: appId,
        client_secret: appSecret,
        fb_exchange_token: userToken,
      });
      const llResp = await fetch(`${META_GRAPH_BASE}/oauth/access_token?${llParams.toString()}`);
      if (llResp.ok) {
        const llJson = (await llResp.json()) as { access_token?: string; expires_in?: number };
        if (llJson.access_token) {
          userToken = llJson.access_token;
          if (llJson.expires_in) expiresInSec = llJson.expires_in;
        }
      }

      // Retrieve user profile + permissions
      const meResp = await fetch(
        `${META_GRAPH_BASE}/me?fields=id,name,picture.type(large)&access_token=${encodeURIComponent(userToken)}`,
      );
      const meJson = (await meResp.json()) as {
        id?: string;
        name?: string;
        picture?: { data?: { url?: string } };
      };
      if (!meResp.ok || !meJson.id) {
        throw new Error('Could not read Facebook account profile.');
      }

      const permResp = await fetch(
        `${META_GRAPH_BASE}/me/permissions?access_token=${encodeURIComponent(userToken)}`,
      );
      const grantedScopes: string[] = [];
      if (permResp.ok) {
        const permJson = (await permResp.json()) as { data?: { permission: string; status: string }[] };
        for (const p of permJson.data || []) {
          if (p.status === 'granted') grantedScopes.push(p.permission);
        }
      }

      const nowIso = new Date().toISOString();
      const expiresAtIso = new Date(Date.now() + expiresInSec * 1000).toISOString();

      saveOAuthAccount({
        ownerUid: stateData.ownerUid,
        provider: 'meta_oauth',
        accountId: meJson.id,
        accountName: meJson.name || 'Facebook Account',
        profilePhotoUrl: meJson.picture?.data?.url,
        accessToken: userToken,
        grantedScopes,
        connectedAt: nowIso,
        expiresAt: expiresAtIso,
      });

      // Retrieve managed Pages and store encrypted Page tokens server-side
      const pagesResp = await fetch(
        `${META_GRAPH_BASE}/me/accounts?fields=id,name,username,category,access_token,picture.type(large)&access_token=${encodeURIComponent(userToken)}`,
      );
      if (pagesResp.ok) {
        const pagesJson = (await pagesResp.json()) as {
          data?: {
            id: string;
            name: string;
            username?: string;
            category?: string;
            access_token?: string;
            picture?: { data?: { url?: string } };
          }[];
        };
        for (const p of pagesJson.data || []) {
          if (!p.id || !p.access_token) continue;
          const safePageId = `fb_${stateData.ownerUid.slice(0, 12)}_${p.id}`;
          savePageSecret({
            pageId: safePageId,
            ownerUid: stateData.ownerUid,
            connectionType: 'meta_oauth',
            fbPageId: p.id,
            pageName: p.name.slice(0, 140),
            pageUsername: p.username,
            pageCategory: p.category,
            photoUrl: p.picture?.data?.url,
            rtmpsUrl: 'rtmps://live-api-s.facebook.com:443/rtmp/',
            pageAccessToken: p.access_token,
            keyMask: 'OAuth Token',
            lastConnectedAt: nowIso,
          });
        }
      }

      const sid = crypto.randomBytes(24).toString('hex');
      res.cookie(FB_SESSION_COOKIE_NAME, sid, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.type('html').send(renderOAuthCallbackHtml(true));
    } catch (err) {
      console.error('[fb-live] OAuth callback error:', err);
      const msg = err instanceof Error ? err.message : 'Token exchange failed';
      res.status(500).type('html').send(renderOAuthCallbackHtml(false, msg));
    }
  });

  // 4. Current Facebook connection status (strictly honest — never fake connected!)
  app.get('/api/fb-live/auth/status', async (req, res) => {
    const user = await verifyBearerUser(req, res, false);
    if (!user) return;

    const acct = getOAuthAccount(user.uid);
    if (!acct) {
      res.json({
        connected: false,
        provider: null,
        accountName: null,
        accountId: null,
        profilePhotoUrl: null,
        grantedScopes: [],
        connectedAt: null,
        expiresAt: null,
        expired: false,
      });
      return;
    }

    const expired = Boolean(acct.expiresAt && new Date(acct.expiresAt).getTime() <= Date.now());
    res.json({
      connected: !expired,
      provider: acct.provider,
      accountName: acct.accountName,
      accountId: acct.accountId,
      profilePhotoUrl: acct.profilePhotoUrl || null,
      grantedScopes: acct.grantedScopes,
      connectedAt: acct.connectedAt,
      expiresAt: acct.expiresAt || null,
      expired,
    });
  });

  // 5. Refresh Facebook Pages from Meta Graph API using stored server-side OAuth token
  app.post('/api/fb-live/auth/refresh', async (req, res) => {
    const user = await verifyBearerUser(req, res, true);
    if (!user) return;

    const acct = getOAuthAccount(user.uid);
    if (!acct) {
      res.status(404).json({ error: 'No OAuth streaming account is connected yet.' });
      return;
    }

    if (acct.provider === 'restream') {
      try {
        let token = acct.accessToken;
        if (acct.refreshToken && acct.expiresAt && new Date(acct.expiresAt).getTime() <= Date.now() + 60_000) {
          const clientId = process.env['STREAMING_PROVIDER_CLIENT_ID']?.trim() || '';
          const clientSecret = process.env['STREAMING_PROVIDER_CLIENT_SECRET']?.trim() || '';
          const basicAuth = Buffer.from(`${clientId}:${clientSecret}`, 'utf8').toString('base64');
          const rResp = await fetch('https://api.restream.io/oauth/token', {
            method: 'POST',
            headers: {
              Authorization: `Basic ${basicAuth}`,
              'Content-Type': 'application/x-www-form-urlencoded',
              Accept: 'application/json',
            },
            body: new URLSearchParams({
              grant_type: 'refresh_token',
              refresh_token: acct.refreshToken,
            }),
          });
          const rJson = (await rResp.json().catch(() => ({}))) as {
            access_token?: string;
            refresh_token?: string;
            expires_in?: number;
          };
          if (!rResp.ok || !rJson.access_token) {
            deleteOAuthAccount(user.uid);
            res.status(401).json({ error: 'Restream session expired. Please reconnect your account.', revoked: true });
            return;
          }
          token = rJson.access_token;
          saveOAuthAccount({
            ...acct,
            accessToken: token,
            refreshToken: rJson.refresh_token || acct.refreshToken,
            expiresAt: new Date(Date.now() + (rJson.expires_in || 3600) * 1000).toISOString(),
          });
        }
        const refreshedPages = await syncRestreamChannels(user.uid, token);
        res.json({ ok: true, refreshedPages });
      } catch (err) {
        res.status(502).json({ error: err instanceof Error ? err.message : 'Unable to refresh Restream channels.' });
      }
      return;
    }

    try {
      const pagesResp = await fetch(
        `${META_GRAPH_BASE}/me/accounts?fields=id,name,username,category,access_token,picture.type(large)&access_token=${encodeURIComponent(acct.accessToken)}`,
      );
      const pagesJson = (await pagesResp.json()) as {
        data?: {
          id: string;
          name: string;
          username?: string;
          category?: string;
          access_token?: string;
          picture?: { data?: { url?: string } };
        }[];
        error?: { message?: string; code?: number };
      };
      if (!pagesResp.ok) {
        if (pagesJson.error?.code === 190) {
          deleteOAuthAccount(user.uid);
          res.status(401).json({ error: 'Facebook permissions expired or were revoked. Please reconnect your account.', revoked: true });
          return;
        }
        throw new Error(pagesJson.error?.message || 'Unable to refresh Facebook Pages.');
      }

      const nowIso = new Date().toISOString();
      let updatedCount = 0;
      for (const p of pagesJson.data || []) {
        if (!p.id || !p.access_token) continue;
        const safePageId = `fb_${user.uid.slice(0, 12)}_${p.id}`;
        savePageSecret({
          pageId: safePageId,
          ownerUid: user.uid,
          connectionType: 'meta_oauth',
          fbPageId: p.id,
          pageName: p.name.slice(0, 140),
          pageUsername: p.username,
          pageCategory: p.category,
          photoUrl: p.picture?.data?.url,
          rtmpsUrl: 'rtmps://live-api-s.facebook.com:443/rtmp/',
          pageAccessToken: p.access_token,
          keyMask: 'OAuth Token',
          lastConnectedAt: nowIso,
        });
        updatedCount += 1;
      }

      res.json({ ok: true, refreshedPages: updatedCount });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to refresh connection.';
      res.status(502).json({ error: msg });
    }
  });

  // 6. Disconnect Facebook account (clears server-side encrypted token & OAuth cookies)
  app.post('/api/fb-live/auth/disconnect', async (req, res) => {
    const originHeader = req.headers.origin;
    if (originHeader && !isAllowedRequestOrigin(originHeader)) {
      res.status(403).json({ error: 'Forbidden origin.' });
      return;
    }
    const user = await verifyBearerUser(req, res, true);
    if (!user) return;

    deleteOAuthAccount(user.uid);
    // Remove OAuth-based page tokens for this user while keeping any manual RTMPS keys if desired
    const allPages = listPageSecretsForOwner(user.uid);
    for (const p of allPages) {
      if (p.connectionType === 'meta_oauth' || p.connectionType === 'restream') {
        deletePageSecret(p.pageId, user.uid);
      }
    }
    res.clearCookie(FB_SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
    res.json({ ok: true });
  });

  // 7. List connected Pages (STRICTLY masked metadata — NEVER exposes raw stream keys or tokens!)
  app.get('/api/fb-live/pages', async (req, res) => {
    const user = await verifyBearerUser(req, res, false);
    if (!user) return;

    const pages = listPageSecretsForOwner(user.uid).map((p) => {
      let host = 'live-api-s.facebook.com';
      try {
        host = new URL(p.rtmpsUrl).hostname;
      } catch {
        // ignore
      }
      return {
        pageId: p.pageId,
        connectionType: p.connectionType,
        fbPageId: p.fbPageId || null,
        pageName: p.pageName,
        pageUsername: p.pageUsername || '',
        pageCategory: p.pageCategory || 'Islamic Community',
        photoUrl: p.photoUrl || '',
        rtmpsHost: host,
        keyMask: p.keyMask,
        status: 'connected',
        canBroadcast: true,
        lastConnectedAt: p.lastConnectedAt,
      };
    });

    res.json({ pages });
  });

  // 8. Save a Direct RTMPS Page destination (encrypted server-side with AES-256-GCM)
  app.post('/api/fb-live/pages/rtmps', async (req, res) => {
    const user = await verifyBearerUser(req, res, true);
    if (!user) return;

    const body = (req.body || {}) as Record<string, unknown>;
    const pageName = String(body['pageName'] || '').trim().slice(0, 140);
    const rawUsernameInput = String(body['pageUsername'] || '').trim().slice(0, 240);
    const pageUsername = /^https?:\/\//i.test(rawUsernameInput)
      ? rawUsernameInput.replace(/^http:\/\//i, 'https://')
      : rawUsernameInput.replace(/^@+/, '').slice(0, 120);
    const pageCategory = String(body['pageCategory'] || 'Religious Organization').trim().slice(0, 80);
    const photoUrl = String(body['photoUrl'] || '').trim().slice(0, 500);
    const rtmpsUrlRaw = String(body['rtmpsUrl'] || 'rtmps://live-api-s.facebook.com:443/rtmp/').trim();
    const streamKeyRaw = String(body['streamKey'] || '').trim();
    const providerHint = String(body['connectionType'] || 'direct_rtmps');
    const connectionType: FbProviderMode =
      providerHint === 'restream' || providerHint === 'castr' || providerHint === 'streamshark'
        ? providerHint
        : 'direct_rtmps';

    if (pageName.length < 2) {
      res.status(400).json({ error: 'Please enter your Facebook Page name.' });
      return;
    }

    const urlCheck = validateRtmpsUrl(rtmpsUrlRaw);
    if (!urlCheck.ok) {
      res.status(400).json({ error: urlCheck.error });
      return;
    }

    if (!isValidStreamKey(streamKeyRaw)) {
      res.status(400).json({ error: 'Please enter a valid Facebook Live Producer Stream Key.' });
      return;
    }

    const existingCount = listPageSecretsForOwner(user.uid).length;
    if (existingCount >= 10) {
      res.status(400).json({ error: 'Maximum of 10 connected Page destinations reached per account.' });
      return;
    }

    const rawId = typeof body['pageId'] === 'string' && isValidSafeId(body['pageId'])
      ? body['pageId']
      : `rtmps_${crypto.randomBytes(6).toString('hex')}`;
    const nowIso = new Date().toISOString();
    const keyMask = maskStreamKey(streamKeyRaw);

    savePageSecret({
      pageId: rawId,
      ownerUid: user.uid,
      connectionType,
      pageName,
      pageUsername,
      pageCategory,
      photoUrl: photoUrl && (photoUrl.startsWith('https://') || photoUrl.startsWith('data:image/')) ? photoUrl : '',
      rtmpsUrl: urlCheck.normalizedUrl,
      streamKey: streamKeyRaw,
      keyMask,
      lastConnectedAt: nowIso,
    });

    res.json({
      ok: true,
      page: {
        pageId: rawId,
        connectionType,
        pageName,
        pageUsername,
        pageCategory,
        photoUrl: photoUrl && photoUrl.startsWith('https://') ? photoUrl : '',
        rtmpsHost: urlCheck.host,
        keyMask,
        status: 'connected',
        canBroadcast: true,
        lastConnectedAt: nowIso,
      },
    });
  });

  // 9. Delete a connected Page destination (ownership verified)
  app.delete('/api/fb-live/pages/:pageId', async (req, res) => {
    const user = await verifyBearerUser(req, res, true);
    if (!user) return;

    const pageId = String(req.params['pageId'] || '');
    if (!isValidSafeId(pageId)) {
      res.status(400).json({ error: 'Invalid Page ID.' });
      return;
    }

    const existing = getPageSecret(pageId);
    if (existing && existing.ownerUid !== user.uid && !isAdminUser(user)) {
      res.status(403).json({ error: 'You do not own this Page destination.' });
      return;
    }

    deletePageSecret(pageId, existing?.ownerUid || user.uid);
    res.json({ ok: true });
  });

  // 10. Start real multi-destination RTMPS live relay (FFmpeg + optional Meta Graph Live Video creation)
  app.post('/api/fb-live/stream/start', async (req, res) => {
    const user = await verifyBearerUser(req, res, true);
    if (!user) return;

    const body = (req.body || {}) as Record<string, unknown>;
    const sessionId = String(body['sessionId'] || `fblive_${crypto.randomBytes(6).toString('hex')}`);
    const title = String(body['title'] || 'UMMAH CONNECT Live Broadcast').trim().slice(0, 160);
    const description = String(body['description'] || '').trim().slice(0, 1200);
    const privacy = ['EVERYONE', 'ALL_FRIENDS', 'SELF'].includes(String(body['privacy']))
      ? String(body['privacy'])
      : 'EVERYONE';
    const qualityRaw = String(body['quality'] || '720p');
    const quality = (['360p', '480p', '720p', '1080p'].includes(qualityRaw) ? qualityRaw : '720p') as
      | '360p'
      | '480p'
      | '720p'
      | '1080p';
    const orientation = body['orientation'] === 'portrait' ? 'portrait' : 'landscape';
    const pageIds = Array.isArray(body['pageIds'])
      ? body['pageIds'].map((x) => String(x)).filter(isValidSafeId).slice(0, 5)
      : [];

    if (!isValidSafeId(sessionId)) {
      res.status(400).json({ error: 'Invalid session identifier.' });
      return;
    }
    if (pageIds.length === 0) {
      res.status(400).json({ error: 'Please select at least one authorized Facebook Page destination.' });
      return;
    }

    const relayDestinations: {
      pageId: string;
      pageName: string;
      fullRtmpsUrl: string;
      secretToRedact: string;
    }[] = [];
    const destinationMeta: {
      pageId: string;
      pageName: string;
      method: FbProviderMode;
      fbVideoUrl?: string;
      videoId?: string;
      error?: string;
    }[] = [];
    const liveVideosForSession: { pageId: string; videoId: string; permalinkUrl?: string }[] = [];

    for (const pid of pageIds) {
      const secret = getPageSecret(pid);
      if (!secret) {
        destinationMeta.push({
          pageId: pid,
          pageName: pid,
          method: 'direct_rtmps',
          error: 'Destination credentials not found on server. Please reconnect this Page.',
        });
        continue;
      }
      if (secret.ownerUid !== user.uid) {
        destinationMeta.push({
          pageId: pid,
          pageName: secret.pageName,
          method: secret.connectionType,
          error: 'Unauthorized Page destination.',
        });
        continue;
      }

      if (secret.connectionType === 'meta_oauth' && secret.fbPageId && secret.pageAccessToken) {
        try {
          const createResp = await fetch(`${META_GRAPH_BASE}/${secret.fbPageId}/live_videos`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              status: 'LIVE_NOW',
              title,
              description,
              privacy: JSON.stringify({ value: privacy }),
              access_token: secret.pageAccessToken,
            }),
          });
          const createJson = (await createResp.json()) as {
            id?: string;
            secure_stream_url?: string;
            stream_url?: string;
            permalink_url?: string;
            error?: { message?: string };
          };
          const streamUrl = createJson.secure_stream_url || createJson.stream_url;
          if (!createResp.ok || !streamUrl) {
            throw new Error(createJson.error?.message || 'Meta declined live video creation. Check Page eligibility & App Review permissions.');
          }
          const validated = validateRtmpsUrl(streamUrl);
          if (!validated.ok) {
            throw new Error(validated.error);
          }
          relayDestinations.push({
            pageId: secret.pageId,
            pageName: secret.pageName,
            fullRtmpsUrl: streamUrl,
            secretToRedact: streamUrl.split('/').pop() || '',
          });
          const fbVideoUrl = createJson.permalink_url
            ? createJson.permalink_url.startsWith('http')
              ? createJson.permalink_url
              : `https://www.facebook.com${createJson.permalink_url}`
            : undefined;
          destinationMeta.push({
            pageId: secret.pageId,
            pageName: secret.pageName,
            method: 'meta_oauth',
            videoId: createJson.id,
            fbVideoUrl,
          });
          if (createJson.id) {
            liveVideosForSession.push({
              pageId: secret.pageId,
              videoId: createJson.id,
              permalinkUrl: fbVideoUrl,
            });
          }
        } catch (err) {
          destinationMeta.push({
            pageId: secret.pageId,
            pageName: secret.pageName,
            method: 'meta_oauth',
            error: err instanceof Error ? err.message : 'Meta Live creation error.',
          });
        }
      } else if (secret.streamKey) {
        const validated = validateRtmpsUrl(secret.rtmpsUrl);
        if (!validated.ok) {
          destinationMeta.push({
            pageId: secret.pageId,
            pageName: secret.pageName,
            method: secret.connectionType,
            error: validated.error,
          });
          continue;
        }
        relayDestinations.push({
          pageId: secret.pageId,
          pageName: secret.pageName,
          fullRtmpsUrl: `${validated.normalizedUrl}${secret.streamKey}`,
          secretToRedact: secret.streamKey,
        });
        destinationMeta.push({
          pageId: secret.pageId,
          pageName: secret.pageName,
          method: secret.connectionType,
        });
      }
    }

    if (relayDestinations.length === 0) {
      res.status(400).json({
        error: destinationMeta[0]?.error || 'No valid streaming destination could be initialized.',
        destinations: destinationMeta,
      });
      return;
    }

    const firstFbUrl = destinationMeta.find((d) => d.fbVideoUrl)?.fbVideoUrl;
    const started = startFfmpegRelaySession({
      sessionId,
      ownerUid: user.uid,
      ownerName: user.name || (user.email ? user.email.split('@')[0] : 'Broadcaster'),
      title,
      description,
      isPublic: privacy !== 'SELF',
      fbVideoUrl: firstFbUrl,
      quality,
      orientation,
      destinations: relayDestinations,
    });

    if (!started.ok) {
      res.status(503).json({ error: started.error });
      return;
    }

    if (liveVideosForSession.length > 0) {
      metaLiveVideoMap.set(sessionId, { ownerUid: user.uid, items: liveVideosForSession });
    }

    res.json({
      ok: true,
      sessionId,
      status: 'live',
      targetBitrateKbps: started.session.targetBitrateKbps,
      destinations: destinationMeta,
    });
  });

  // 11. Receive live binary MediaRecorder WebM chunks and pipe to FFmpeg
  app.post(
    '/api/fb-live/stream/:sessionId/chunk',
    express.raw({ type: ['application/octet-stream', 'video/webm', 'video/mp4'], limit: '10mb' }),
    async (req, res) => {
      const user = await verifyBearerUser(req, res, true);
      if (!user) return;

      const sessionId = String(req.params['sessionId'] || '');
      if (!isValidSafeId(sessionId)) {
        res.status(400).json({ error: 'Invalid session ID.' });
        return;
      }

      const bodyBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (bodyBuf.length === 0) {
        res.status(400).json({ error: 'Empty media chunk.' });
        return;
      }

      const result = pushChunkToRelaySession(sessionId, user.uid, bodyBuf);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      res.json({ ok: true, aliveTargets: result.aliveTargets, bitrateKbps: result.bitrateKbps });
    },
  );

  // 12. Stream health monitor
  app.get('/api/fb-live/stream/:sessionId/health', async (req, res) => {
    const user = await verifyBearerUser(req, res, false);
    if (!user) return;

    const sessionId = String(req.params['sessionId'] || '');
    const health = getRelaySessionHealth(sessionId, user.uid, isAdminUser(user));
    if (!health) {
      res.status(404).json({ error: 'Streaming session not found.' });
      return;
    }
    res.json(health);
  });

  // 12b. Public in-app Live Viewer endpoints (no login required — guests & users can watch live!)
  // Includes both in-app Studio broadcasts (HLS) AND direct-from-Facebook-Page live broadcasts (Meta Graph API + connected channels)
  app.get('/api/fb-live/public/live', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');

    const studioBroadcasts = listPublicLiveBroadcasts().map((b) => ({
      ...b,
      source: 'app_studio' as const,
      pagePhotoUrl: null as string | null,
      embedUrl: null as string | null,
    }));

    const directLives = await fetchConnectedPageDirectLives();

    // Deduplicate if an active in-app studio broadcast already created this same Facebook Live video
    const studioFbUrls = new Set(
      studioBroadcasts
        .map((b) => (b.fbVideoUrl ? b.fbVideoUrl.replace(/\/+$/, '').toLowerCase() : ''))
        .filter(Boolean),
    );
    const studioFbVideoIds = new Set<string>();
    for (const entry of metaLiveVideoMap.values()) {
      for (const item of entry.items) {
        if (item.videoId) studioFbVideoIds.add(`fbpage_${item.videoId}`);
      }
    }

    const uniqueDirectLives = directLives.filter((d) => {
      if (studioFbVideoIds.has(d.sessionId)) return false;
      const normUrl = d.fbVideoUrl.replace(/\/+$/, '').toLowerCase();
      if (normUrl && studioFbUrls.has(normUrl)) return false;
      return true;
    });

    const broadcasts = [...studioBroadcasts, ...uniqueDirectLives];

    // Safe public directory of connected Facebook Pages so viewers can tune in even if a Page went live directly via Facebook
    const allPages = listAllConnectedPageSecrets();
    const seenChannelKeys = new Set<string>();
    const channels = allPages
      .filter((p) => p.connectionType !== 'restream' || Boolean(p.pageUsername && p.pageUsername !== 'restream'))
      .map((p) => {
        const channelId = hashPublicChannelId(p.pageId);
        const livePageUrl = buildFacebookPageLiveUrl(
          p.pageUsername && p.pageUsername !== 'restream' ? p.pageUsername : undefined,
          p.fbPageId,
        );
        const matchingDirect = uniqueDirectLives.find((d) => d.pageKey === channelId);
        const matchingStudio = studioBroadcasts.find((s) => s.pageNames.includes(p.pageName));
        const activeSessionId = matchingStudio?.sessionId || matchingDirect?.sessionId || null;
        return {
          channelId,
          pageName: p.pageName,
          pageCategory: p.pageCategory || 'Islamic Community',
          photoUrl: p.photoUrl && (p.photoUrl.startsWith('https://') || p.photoUrl.startsWith('data:image/')) ? p.photoUrl : null,
          livePageUrl,
          embedUrl: livePageUrl ? buildFacebookEmbedUrl(livePageUrl) : null,
          autoDetectSupported: p.connectionType === 'meta_oauth' && Boolean(p.fbPageId && p.pageAccessToken),
          isLiveNow: Boolean(activeSessionId),
          activeSessionId,
        };
      })
      .filter((c) => {
        const dedupeKey = c.livePageUrl || c.pageName.toLowerCase();
        if (seenChannelKeys.has(dedupeKey)) return false;
        seenChannelKeys.add(dedupeKey);
        return true;
      })
      .slice(0, 20);

    res.json({ broadcasts, channels });
  });

  app.post('/api/fb-live/public/:sessionId/heartbeat', (req, res) => {
    const sessionId = String(req.params['sessionId'] || '');
    if (!isValidSafeId(sessionId)) {
      res.status(400).json({ error: 'Invalid session ID.' });
      return;
    }
    if (sessionId.startsWith('fbpage_')) {
      const found = directLiveCache.items.find((d) => d.sessionId === sessionId);
      res.json({ viewerCount: found?.viewerCount ?? 0 });
      return;
    }
    const viewerId = String((req.body as Record<string, unknown> | undefined)?.['viewerId'] || '');
    const count = recordPublicViewerHeartbeat(sessionId, viewerId);
    if (count === null) {
      res.status(404).json({ error: 'Broadcast is not live.' });
      return;
    }
    res.json({ viewerCount: count });
  });

  app.get('/api/fb-live/public/:sessionId/hls/:file', (req, res) => {
    const sessionId = String(req.params['sessionId'] || '');
    const file = String(req.params['file'] || '');
    if (!isValidSafeId(sessionId)) {
      res.status(400).end();
      return;
    }
    const fullPath = resolvePublicHlsFile(sessionId, file);
    if (!fullPath) {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader(
      'Content-Type',
      file.endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : 'video/mp2t',
    );
    res.sendFile(fullPath);
  });

  // 13. Live comments, reactions & viewer count (honestly gated if Direct RTMPS mode)
  app.get('/api/fb-live/stream/:sessionId/engagement', async (req, res) => {
    const user = await verifyBearerUser(req, res, false);
    if (!user) return;

    const sessionId = String(req.params['sessionId'] || '');
    const entry = metaLiveVideoMap.get(sessionId);
    if (!entry || entry.ownerUid !== user.uid || entry.items.length === 0) {
      res.json({
        supported: false,
        requiresAppReview: true,
        message: 'Live Facebook viewers, comments & reactions require official Meta OAuth with approved pages_read_engagement permission.',
        liveViews: null,
        comments: [],
        reactions: null,
      });
      return;
    }

    const first = entry.items[0];
    const secret = getPageSecret(first.pageId);
    if (!secret?.pageAccessToken) {
      res.json({ supported: false, requiresAppReview: true, liveViews: null, comments: [], reactions: null });
      return;
    }

    try {
      const resp = await fetch(
        `${META_GRAPH_BASE}/${first.videoId}?fields=live_views,status,comments.limit(20).order(reverse_chronological){id,from{name},message,created_time}&access_token=${encodeURIComponent(secret.pageAccessToken)}`,
      );
      if (!resp.ok) {
        res.json({
          supported: false,
          requiresAppReview: true,
          message: 'Meta Graph API did not return engagement metrics (verify pages_read_engagement permission).',
          liveViews: null,
          comments: [],
          reactions: null,
        });
        return;
      }
      const data = (await resp.json()) as {
        live_views?: number;
        comments?: { data?: { id: string; from?: { name?: string }; message: string; created_time: string }[] };
      };
      res.json({
        supported: true,
        requiresAppReview: false,
        liveViews: typeof data.live_views === 'number' ? data.live_views : 0,
        comments: (data.comments?.data || []).map((c) => ({
          id: c.id,
          author: c.from?.name || 'Facebook Viewer',
          message: c.message,
          createdAt: c.created_time,
        })),
        reactions: null,
      });
    } catch {
      res.json({ supported: false, requiresAppReview: true, liveViews: null, comments: [], reactions: null });
    }
  });

  // 14. Stop active live broadcast (owner or admin)
  app.post('/api/fb-live/stream/:sessionId/stop', async (req, res) => {
    const user = await verifyBearerUser(req, res, true);
    if (!user) return;

    const sessionId = String(req.params['sessionId'] || '');
    const stopped = stopFfmpegRelaySession(sessionId, user.uid, isAdminUser(user));

    const metaEntry = metaLiveVideoMap.get(sessionId);
    if (metaEntry && (metaEntry.ownerUid === user.uid || isAdminUser(user))) {
      for (const item of metaEntry.items) {
        const secret = getPageSecret(item.pageId);
        if (secret?.pageAccessToken) {
          fetch(`${META_GRAPH_BASE}/${item.videoId}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              end_live_video: 'true',
              access_token: secret.pageAccessToken,
            }),
          }).catch(() => {});
        }
      }
      metaLiveVideoMap.delete(sessionId);
    }

    res.json({ ok: true, stopped });
  });

  // 15. Admin real-time active relay monitor
  app.get('/api/fb-live/admin/active-streams', async (req, res) => {
    const user = await verifyBearerUser(req, res, true);
    if (!user) return;
    if (!isAdminUser(user)) {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    res.json({ streams: listActiveStreamSummariesForAdmin() });
  });

  // 16. Official Meta Webhook Verification & HMAC-SHA256 Signed Event Receiver
  app.get('/api/fb-live/webhook', (req, res) => {
    const mode = String(req.query['hub.mode'] || '');
    const token = String(req.query['hub.verify_token'] || '');
    const challenge = String(req.query['hub.challenge'] || '');
    const verifyToken = process.env['META_WEBHOOK_VERIFY_TOKEN']?.trim();

    if (mode === 'subscribe' && verifyToken && token === verifyToken) {
      res.status(200).type('text/plain').send(challenge);
      return;
    }
    res.status(403).send('Verification failed');
  });

  app.post(
    '/api/fb-live/webhook',
    express.raw({ type: 'application/json', limit: '2mb' }),
    (req, res) => {
      const appSecret = process.env['META_APP_SECRET']?.trim();
      const sigHeader = String(req.headers['x-hub-signature-256'] || '');
      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);

      if (!appSecret || !sigHeader.startsWith('sha256=')) {
        res.status(403).json({ error: 'Webhook signature verification unavailable or missing.' });
        return;
      }

      const expected = 'sha256=' + crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');
      const expectedBuf = Buffer.from(expected, 'utf8');
      const actualBuf = Buffer.from(sigHeader, 'utf8');
      if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
        res.status(401).json({ error: 'Invalid webhook signature.' });
        return;
      }

      // Acknowledge signed Meta webhook promptly
      res.status(200).json({ received: true });
    },
  );
}
