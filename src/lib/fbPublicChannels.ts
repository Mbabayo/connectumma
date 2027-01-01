import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import type { FbPageRecord } from './fbLiveTypes';

export interface PersistentPublicChannel {
  channelId: string;
  ownerUid?: string;
  pageName: string;
  pageCategory: string;
  photoUrl: string | null;
  livePageUrl: string | null;
  activeVideoUrl: string | null;
  embedUrl: string | null;
  autoDetectSupported: boolean;
  isLiveNow: boolean;
  activeSessionId: string | null;
}

const ALLOWED_FB_HOSTS = new Set([
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'web.facebook.com',
  'fb.watch',
]);

export function sanitizeFacebookUrl(raw: string | undefined | null): string | null {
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
    // Unwrap Meta plugins/video.php?href=... if someone pastes an embed URL
    if (parsed.pathname.toLowerCase().includes('/plugins/video.php')) {
      const innerHref = parsed.searchParams.get('href');
      if (innerHref) {
        const innerParsed = new URL(innerHref);
        if (
          innerParsed.protocol === 'https:' &&
          ALLOWED_FB_HOSTS.has(innerParsed.hostname.toLowerCase())
        ) {
          return innerParsed.toString();
        }
      }
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Returns true only for specific Facebook video URLs that Meta's plugins/video.php
 * can actually embed without showing "Video unavailable".
 */
export function isSpecificFacebookVideoUrl(fbUrl: string | null | undefined): boolean {
  if (!fbUrl) return false;
  try {
    const parsed = new URL(fbUrl);
    const host = parsed.hostname.toLowerCase();
    if (host === 'fb.watch') return parsed.pathname.length > 2;
    const p = parsed.pathname.toLowerCase();
    const hasVideoParam = Boolean(parsed.searchParams.get('v'));
    return (
      p.includes('/videos/') ||
      p.includes('/live_videos/') ||
      (p.includes('/watch') && (hasVideoParam || /\/watch\/\d+/.test(p))) ||
      p.includes('/reel/') ||
      p.includes('/share/v/') ||
      p.includes('/share/r/')
    );
  } catch {
    return false;
  }
}

export function buildFacebookPageLiveUrl(
  pageUsername?: string | null,
  fbPageId?: string | null,
): string | null {
  const raw = String(pageUsername || '').trim();
  if (raw && raw !== 'restream') {
    if (/^https?:\/\//i.test(raw)) {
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

export function buildFacebookEmbedUrl(fbUrl: string | null | undefined): string | null {
  if (!fbUrl || !isSpecificFacebookVideoUrl(fbUrl)) return null;
  return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(fbUrl)}&show_text=false&autoplay=true&mute=false`;
}

function safeDocId(pageId: string): string {
  return pageId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

/**
 * Saves a non-secret public TV channel entry to Firestore so connected
 * Facebook Pages persist across container restarts and deployments.
 */
export async function syncPublicFbChannel(ownerUid: string, page: FbPageRecord): Promise<void> {
  const livePageUrl = buildFacebookPageLiveUrl(page.pageUsername, page.fbPageId);
  if (!livePageUrl) return;
  const channelId = safeDocId(page.pageId);
  const photoUrl =
    page.photoUrl && page.photoUrl.startsWith('https://') ? page.photoUrl.slice(0, 500) : '';

  try {
    await setDoc(
      doc(db, 'public_fb_channels', channelId),
      {
        channelId,
        ownerUid,
        pageName: page.pageName.slice(0, 140),
        pageCategory: (page.pageCategory || 'Religious Organization').slice(0, 80),
        photoUrl,
        livePageUrl: livePageUrl.slice(0, 500),
        connectionType: page.connectionType,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch {
    // Non-fatal if rules haven't propagated yet or user is offline
  }
}

/**
 * Lets a verified broadcaster publish or clear the exact Facebook Live video URL
 * (e.g. https://www.facebook.com/page/videos/123456789/ or https://fb.watch/...)
 * so guests watch the actual live video directly inside the TV screen.
 */
export async function setPublicChannelActiveVideo(
  pageId: string,
  rawVideoUrl: string | null,
): Promise<{ ok: boolean; error?: string; cleanUrl?: string | null }> {
  const trimmed = String(rawVideoUrl || '').trim();
  if (!trimmed) {
    try {
      await updateDoc(doc(db, 'public_fb_channels', safeDocId(pageId)), {
        activeVideoUrl: '',
        updatedAt: serverTimestamp(),
      });
      return { ok: true, cleanUrl: null };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Unable to clear live link.' };
    }
  }

  const safeUrl = sanitizeFacebookUrl(trimmed.replace(/^http:\/\//i, 'https://'));
  if (!safeUrl || !isSpecificFacebookVideoUrl(safeUrl)) {
    return {
      ok: false,
      error:
        'Paste the specific live video link from Facebook (tap Share → Copy link on the live broadcast, e.g. facebook.com/page/videos/12345... or fb.watch/...).',
    };
  }

  try {
    await updateDoc(doc(db, 'public_fb_channels', safeDocId(pageId)), {
      activeVideoUrl: safeUrl.slice(0, 500),
      updatedAt: serverTimestamp(),
    });
    return { ok: true, cleanUrl: safeUrl };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Unable to publish live link.' };
  }
}

export async function upsertPublicFbChannel(params: {
  ownerUid: string;
  pageName: string;
  pageCategory?: string;
  livePageUrl?: string;
  activeVideoUrl?: string | null;
  channelId?: string;
  isExisting?: boolean;
}): Promise<{ ok: boolean; error?: string; channelId?: string }> {
  const cleanName = params.pageName.trim().slice(0, 140);
  if (!cleanName) {
    return { ok: false, error: 'Enter the Facebook Page name.' };
  }

  const rawVideo = String(params.activeVideoUrl || '').trim();
  let cleanActiveVideo = '';
  if (rawVideo) {
    const safeVideo = sanitizeFacebookUrl(rawVideo.replace(/^http:\/\//i, 'https://'));
    if (!safeVideo || !isSpecificFacebookVideoUrl(safeVideo)) {
      return {
        ok: false,
        error:
          'Paste the specific live video link from Facebook (tap Share → Copy link on the live broadcast, e.g. facebook.com/page/videos/12345... or fb.watch/...).',
      };
    }
    cleanActiveVideo = safeVideo.slice(0, 500);
  }

  let cleanLivePage = params.livePageUrl
    ? sanitizeFacebookUrl(params.livePageUrl.replace(/^http:\/\//i, 'https://'))
    : null;
  if (!cleanLivePage && cleanActiveVideo) {
    try {
      const parsed = new URL(cleanActiveVideo);
      const firstSeg = parsed.pathname.split('/').filter(Boolean)[0];
      if (firstSeg && !['watch', 'reel', 'share', 'plugins'].includes(firstSeg.toLowerCase())) {
        cleanLivePage = `https://www.facebook.com/${encodeURIComponent(firstSeg)}/live`;
      } else {
        cleanLivePage = cleanActiveVideo;
      }
    } catch {
      cleanLivePage = cleanActiveVideo;
    }
  }
  if (!cleanLivePage) {
    return {
      ok: false,
      error: 'Enter the Facebook Page URL (e.g. https://www.facebook.com/MasjiduAhlilHadith/live) or a live video link.',
    };
  }

  const idSource = params.channelId || cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const channelId = safeDocId(idSource || `ch_${Date.now()}`);

  try {
    if (params.isExisting && params.channelId) {
      await updateDoc(doc(db, 'public_fb_channels', channelId), {
        pageName: cleanName,
        livePageUrl: cleanLivePage.slice(0, 500),
        activeVideoUrl: cleanActiveVideo,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        doc(db, 'public_fb_channels', channelId),
        {
          channelId,
          ownerUid: params.ownerUid,
          pageName: cleanName,
          pageCategory: (params.pageCategory || 'Religious Organization').slice(0, 80),
          photoUrl: '',
          livePageUrl: cleanLivePage.slice(0, 500),
          activeVideoUrl: cleanActiveVideo,
          connectionType: 'direct_rtmps',
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }
    return { ok: true, channelId };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Unable to save TV channel.' };
  }
}

export async function removePublicFbChannel(pageId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'public_fb_channels', safeDocId(pageId)));
  } catch {
    // Non-fatal
  }
}

function parsePublicChannelDoc(docId: string, d: Record<string, unknown>): PersistentPublicChannel | null {
  const livePageUrl = sanitizeFacebookUrl(d.livePageUrl ? String(d.livePageUrl) : null);
  if (!livePageUrl) return null;
  const rawActive = d.activeVideoUrl ? sanitizeFacebookUrl(String(d.activeVideoUrl)) : null;
  const activeVideoUrl = rawActive && isSpecificFacebookVideoUrl(rawActive) ? rawActive : null;
  return {
    channelId: String(d.channelId || docId),
    ownerUid: d.ownerUid ? String(d.ownerUid) : undefined,
    pageName: String(d.pageName || 'Facebook Live Channel'),
    pageCategory: String(d.pageCategory || 'Islamic Community'),
    photoUrl: d.photoUrl && String(d.photoUrl).startsWith('https://') ? String(d.photoUrl) : null,
    livePageUrl,
    activeVideoUrl,
    embedUrl: activeVideoUrl ? buildFacebookEmbedUrl(activeVideoUrl) : null,
    autoDetectSupported: d.connectionType === 'meta_oauth',
    isLiveNow: Boolean(activeVideoUrl),
    activeSessionId: null,
  };
}

export async function listPersistentPublicFbChannels(): Promise<PersistentPublicChannel[]> {
  try {
    const snap = await getDocs(query(collection(db, 'public_fb_channels'), limit(20)));
    const items: (PersistentPublicChannel | null)[] = snap.docs.map((dc) =>
      parsePublicChannelDoc(dc.id, dc.data() as Record<string, unknown>),
    );
    return items.filter((x): x is PersistentPublicChannel => x !== null);
  } catch {
    return [];
  }
}

/**
 * Subscribes in real time to public connected Facebook TV channels so Watch TV
 * switches immediately when a broadcaster publishes or clears a live video URL.
 */
export function subscribePersistentPublicFbChannels(
  onUpdate: (channels: PersistentPublicChannel[]) => void,
): Unsubscribe {
  try {
    const q = query(collection(db, 'public_fb_channels'), limit(20));
    return onSnapshot(
      q,
      (snap) => {
        const items: (PersistentPublicChannel | null)[] = snap.docs.map((dc) =>
          parsePublicChannelDoc(dc.id, dc.data() as Record<string, unknown>),
        );
        onUpdate(items.filter((x): x is PersistentPublicChannel => x !== null));
      },
      () => {
        // Non-fatal fallback; polling continues in parallel
      },
    );
  } catch {
    return () => {};
  }
}
