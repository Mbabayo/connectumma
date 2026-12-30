import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

function createFirestoreDb() {
  const isBrowser = typeof window !== 'undefined';
  const baseSettings = isBrowser
    ? {
        experimentalAutoDetectLongPolling: true,
        experimentalLongPollingOptions: { timeoutSeconds: 30 },
        ignoreUndefinedProperties: true,
      }
    : {
        ignoreUndefinedProperties: true,
      };

  if (isBrowser) {
    try {
      return initializeFirestore(
        app,
        {
          ...baseSettings,
          localCache: persistentLocalCache({
            tabManager: persistentMultipleTabManager(),
          }),
        },
        firebaseConfig.firestoreDatabaseId
      );
    } catch {
      try {
        return initializeFirestore(
          app,
          {
            ...baseSettings,
            localCache: memoryLocalCache(),
          },
          firebaseConfig.firestoreDatabaseId
        );
      } catch {
        return getFirestore(app, firebaseConfig.firestoreDatabaseId);
      }
    }
  }

  try {
    return initializeFirestore(app, baseSettings, firebaseConfig.firestoreDatabaseId);
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreDb();
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const ADMIN_BOOTSTRAP_EMAIL = 'abuahmadpos@gmail.com';
export const ADMIN_EMAILS: readonly string[] = [
  ADMIN_BOOTSTRAP_EMAIL,
  'mbabayos@gmail.com',
];

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return ADMIN_EMAILS.some((e) => e.toLowerCase() === normalized);
}

export const USERNAME_AUTH_DOMAIN = 'users.ummahconnect.app';
const USERNAME_RE = /^[a-z0-9._-]{3,24}$/;

export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@+/, '').toLowerCase();
}

export function isValidUsername(raw: string): boolean {
  return USERNAME_RE.test(normalizeUsername(raw));
}

export function usernameToAuthEmail(raw: string): string {
  return `${normalizeUsername(raw)}@${USERNAME_AUTH_DOMAIN}`;
}

export function isUsernameAccountEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(`@${USERNAME_AUTH_DOMAIN}`);
}

export function extractUsernameFromEmail(email?: string | null): string | null {
  if (!isUsernameAccountEmail(email) || !email) return null;
  return email.trim().toLowerCase().slice(0, -(USERNAME_AUTH_DOMAIN.length + 1));
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testFirestoreConnection(): Promise<boolean> {
  if (connectionTested) return true;
  connectionTested = true;

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    console.warn('Firestore startup check skipped while device is offline.');
    return false;
  }

  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
    connectionTested = false;
    return false;
  }

  const ref = doc(db, 'test', 'connection');
  try {
    await getDocFromServer(ref);
    return true;
  } catch (error) {
    const message =
      error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code ?? '').toLowerCase()
        : '';

    if (code === 'invalid-argument' || (code === 'not-found' && message.includes('database'))) {
      console.error('Please check your Firebase configuration.', error);
      return false;
    }

    // A missing test/connection document still confirms the Firestore backend is online.
    if (code === 'not-found') {
      return true;
    }

    const isTransientOffline =
      code === 'unavailable' ||
      code === 'deadline-exceeded' ||
      message.includes('the client is offline') ||
      message.includes('could not reach cloud firestore') ||
      message.includes("didn't respond") ||
      message.includes('network');

    if (isTransientOffline) {
      console.warn(
        'Firestore backend did not respond yet; operating in offline mode until connectivity stabilizes.'
      );
      return false;
    }

    // Permission-denied or other server responses still confirm the backend is reachable.
    return true;
  }
}
