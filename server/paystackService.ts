/**
 * Server-side Paystack API client for Dedicated Virtual Accounts (DVA)
 * and instant wallet funding checkout.
 *
 * Reads ONLY server-side environment variables:
 *   - PAYSTACK_SECRET_KEY (required for live/test API calls)
 *   - PAYSTACK_PREFERRED_BANK (optional, defaults to 'wema-bank')
 *
 * NEVER hardcode keys, NEVER expose secret keys to the browser, and NEVER fabricate account numbers.
 */

const PAYSTACK_API_BASE = 'https://api.paystack.co';
const REQUEST_TIMEOUT_MS = 12_000;

export interface PaystackPublicStatus {
  configured: boolean;
  mode: 'live' | 'test' | 'unconfigured';
  preferredBank: string;
  webhookPath: string;
  dvaAvailable?: boolean | null;
  availableProviders?: Array<{ slug: string; bankName: string }>;
  dvaNotice?: string | null;
}

export interface PaystackDvaResult {
  customerCode: string;
  dvaId: string | null;
  bankName: string | null;
  bankSlug: string | null;
  accountNumber: string | null;
  accountName: string | null;
  status: 'active' | 'pending';
  message: string;
}

export interface PaystackCustomerInput {
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  metadata?: Record<string, unknown>;
}

export class PaystackError extends Error {
  statusCode: number;
  dvaUnavailable: boolean;
  constructor(message: string, statusCode = 502, dvaUnavailable = false) {
    super(message);
    this.name = 'PaystackError';
    this.statusCode = statusCode;
    this.dvaUnavailable = dvaUnavailable;
  }
}

export function isDvaUnavailableMessage(msg: string): boolean {
  return /nuban.*not\s+available|dedicated.*not\s+available|not\s+available.*business|not\s+enabled.*dedicated|not\s+eligible.*virtual|unavailable\s+for\s+your\s+business|starter\s+business/i.test(
    msg
  );
}

export function getPaystackSecretKey(): string {
  return (process.env['PAYSTACK_SECRET_KEY'] ?? '').trim();
}

export function isPaystackConfigured(): boolean {
  return getPaystackSecretKey().length > 0;
}

export function getDefaultPreferredBank(): string {
  const configured = (process.env['PAYSTACK_PREFERRED_BANK'] ?? '').trim().toLowerCase();
  if (configured) return configured;
  // In Paystack test mode, 'test-bank' is supported out of the box if no bank is specified
  return getPaystackSecretKey().startsWith('sk_test_') ? 'test-bank' : 'wema-bank';
}

export function getPaystackPublicStatus(): PaystackPublicStatus {
  const key = getPaystackSecretKey();
  const mode: PaystackPublicStatus['mode'] = !key
    ? 'unconfigured'
    : key.startsWith('sk_live_')
    ? 'live'
    : 'test';
  return {
    configured: key.length > 0,
    mode,
    preferredBank: getDefaultPreferredBank(),
    webhookPath: '/api/webhooks/paystack',
  };
}

let cachedDvaProbe: { at: number; keyPrefix: string; status: PaystackPublicStatus } | null = null;

/**
 * Fetches DVA partner banks enabled for this Paystack business account.
 * Cached briefly so status polls don't spam Paystack.
 */
export async function fetchAvailableDvaProviders(): Promise<Array<{ slug: string; bankName: string }>> {
  const data = await paystackRequest<Array<{ provider_slug?: string; bank_name?: string }>>(
    '/dedicated_account/available_providers',
    { method: 'GET' }
  );
  if (!Array.isArray(data)) return [];
  return data
    .filter((p) => typeof p?.provider_slug === 'string' && p.provider_slug.trim().length > 0)
    .map((p) => ({
      slug: String(p.provider_slug).trim().toLowerCase(),
      bankName: String(p.bank_name || p.provider_slug).trim(),
    }));
}

export async function probePaystackPublicStatus(force = false): Promise<PaystackPublicStatus> {
  const base = getPaystackPublicStatus();
  if (!base.configured) {
    return { ...base, dvaAvailable: null, availableProviders: [], dvaNotice: null };
  }
  const keyPrefix = getPaystackSecretKey().slice(0, 12);
  if (!force && cachedDvaProbe && cachedDvaProbe.keyPrefix === keyPrefix && Date.now() - cachedDvaProbe.at < 60_000) {
    return cachedDvaProbe.status;
  }
  try {
    const providers = await fetchAvailableDvaProviders();
    const available = providers.length > 0;
    const status: PaystackPublicStatus = {
      ...base,
      dvaAvailable: available,
      availableProviders: providers,
      dvaNotice: available
        ? null
        : 'Permanent NUBAN accounts are not enabled on this Paystack business yet. Upgrade to a Registered Business in Paystack and activate Dedicated Virtual Accounts. Meanwhile, Instant Paystack Bank Transfer checkout works right now!',
    };
    cachedDvaProbe = { at: Date.now(), keyPrefix, status };
    return status;
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    const unavail = isDvaUnavailableMessage(msg);
    const status: PaystackPublicStatus = {
      ...base,
      dvaAvailable: unavail ? false : null,
      availableProviders: [],
      dvaNotice: unavail
        ? 'Permanent NUBAN accounts are not enabled on this Paystack business yet. Instant Paystack Bank Transfer checkout works right now!'
        : null,
    };
    cachedDvaProbe = { at: Date.now(), keyPrefix, status };
    return status;
  }
}

async function paystackRequest<T = Record<string, unknown>>(
  endpointPath: string,
  options: { method?: 'GET' | 'POST'; body?: Record<string, unknown> } = {}
): Promise<T> {
  const secretKey = getPaystackSecretKey();
  if (!secretKey) {
    throw new PaystackError(
      'Paystack is not configured yet. Add PAYSTACK_SECRET_KEY in Settings → Secrets to generate real wallet account numbers.',
      503
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const resp = await fetch(`${PAYSTACK_API_BASE}${endpointPath}`, {
      method: options.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const json = (await resp.json().catch(() => ({}))) as {
      status?: boolean;
      message?: string;
      data?: T;
    };

    if (!resp.ok || json.status === false) {
      const msg =
        (typeof json.message === 'string' && json.message.trim()) ||
        `Paystack API request failed (${resp.status}).`;
      throw new PaystackError(msg, resp.status >= 400 && resp.status < 500 ? 400 : 502);
    }

    return (json.data ?? ({} as T)) as T;
  } catch (err) {
    if (err instanceof PaystackError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new PaystackError('Paystack request timed out. Please try again.', 504);
    }
    throw new PaystackError('Unable to reach Paystack right now. Please try again.', 502);
  } finally {
    clearTimeout(timer);
  }
}

export function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const clean = fullName.trim().replace(/\s+/g, ' ');
  const parts = clean.split(' ').filter(Boolean);
  if (parts.length === 0) return { firstName: 'Ummah', lastName: 'Member' };
  if (parts.length === 1) return { firstName: parts[0], lastName: 'Member' };
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  };
}

/**
 * Fetches an existing Paystack customer by email/code or creates a new one.
 */
export async function createOrGetPaystackCustomer(
  input: PaystackCustomerInput
): Promise<{ customerCode: string; email: string }> {
  const email = input.email.trim().toLowerCase();
  try {
    const existing = await paystackRequest<{ customer_code?: string; email?: string }>(
      `/customer/${encodeURIComponent(email)}`,
      { method: 'GET' }
    );
    if (existing?.customer_code) {
      return { customerCode: existing.customer_code, email: existing.email || email };
    }
  } catch {
    // Customer does not exist yet — create below
  }

  const created = await paystackRequest<{ customer_code?: string; email?: string }>('/customer', {
    method: 'POST',
    body: {
      email,
      first_name: input.firstName.trim().slice(0, 60) || 'Ummah',
      last_name: input.lastName.trim().slice(0, 60) || 'Member',
      ...(input.phone ? { phone: input.phone.trim().slice(0, 24) } : {}),
      ...(input.metadata ? { metadata: input.metadata } : {}),
    },
  });

  if (!created?.customer_code) {
    throw new PaystackError('Paystack did not return a customer code.', 502);
  }

  return { customerCode: created.customer_code, email: created.email || email };
}

interface RawDedicatedAccount {
  id?: number | string;
  account_number?: string;
  account_name?: string;
  active?: boolean;
  assigned?: boolean;
  bank?: {
    name?: string;
    slug?: string;
  };
}

/**
 * Checks if a Paystack customer already has an assigned Dedicated Virtual Account.
 */
export async function fetchCustomerDedicatedAccount(
  customerCodeOrEmail: string
): Promise<PaystackDvaResult | null> {
  const customer = await paystackRequest<{
    customer_code?: string;
    dedicated_account?: RawDedicatedAccount | null;
    dedicated_accounts?: RawDedicatedAccount[] | null;
  }>(`/customer/${encodeURIComponent(customerCodeOrEmail)}`, { method: 'GET' });

  const customerCode = customer?.customer_code || customerCodeOrEmail;
  const candidate =
    customer?.dedicated_account ??
    (Array.isArray(customer?.dedicated_accounts) ? customer.dedicated_accounts[0] : null);

  if (candidate?.account_number) {
    return {
      customerCode,
      dvaId: candidate.id !== undefined ? String(candidate.id) : null,
      bankName: candidate.bank?.name ? String(candidate.bank.name) : null,
      bankSlug: candidate.bank?.slug ? String(candidate.bank.slug) : null,
      accountNumber: String(candidate.account_number),
      accountName: candidate.account_name ? String(candidate.account_name) : null,
      status: 'active',
      message: 'Dedicated virtual account ready.',
    };
  }
  return null;
}

/**
 * Creates or retrieves a Paystack Dedicated Virtual Account (NUBAN) for a user.
 * First checks if an account already exists; otherwise calls POST /dedicated_account
 * and falls back to /dedicated_account/assign when needed.
 */
export async function provisionPaystackVirtualAccount(params: {
  userId: string;
  fullName: string;
  email: string;
  phone?: string | null;
  preferredBank?: string;
}): Promise<PaystackDvaResult> {
  const { firstName, lastName } = splitFullName(params.fullName);
  let preferredBank = (params.preferredBank || '').trim().toLowerCase();
  if (!preferredBank) {
    // Check live Paystack providers enabled for this business before falling back to configured default
    const envBank = (process.env['PAYSTACK_PREFERRED_BANK'] ?? '').trim().toLowerCase();
    preferredBank = envBank || getDefaultPreferredBank();
    if (!envBank) {
      try {
        const providers = await fetchAvailableDvaProviders();
        if (providers.length > 0) {
          const match = providers.find((p) => p.slug === preferredBank) ?? providers[0];
          preferredBank = match.slug;
        }
      } catch {
        // Proceed with default; error handler below will clarify if DVA is unavailable
      }
    }
  }

  // Step 1: Ensure Paystack customer exists
  const customer = await createOrGetPaystackCustomer({
    email: params.email,
    firstName,
    lastName,
    phone: params.phone,
    metadata: { userId: params.userId, app: 'ummah-connect' },
  });

  // Step 2: Check if Paystack already assigned an account to this customer
  try {
    const existingDva = await fetchCustomerDedicatedAccount(customer.customerCode);
    if (existingDva?.accountNumber) {
      return existingDva;
    }
  } catch {
    // Continue to creation
  }

  // Step 3: Request Dedicated Virtual Account directly
  try {
    const dva = await paystackRequest<RawDedicatedAccount>('/dedicated_account', {
      method: 'POST',
      body: {
        customer: customer.customerCode,
        preferred_bank: preferredBank,
        ...(params.phone ? { phone: params.phone.trim().slice(0, 24) } : {}),
        first_name: firstName,
        last_name: lastName,
      },
    });

    if (dva?.account_number) {
      return {
        customerCode: customer.customerCode,
        dvaId: dva.id !== undefined ? String(dva.id) : null,
        bankName: dva.bank?.name ? String(dva.bank.name) : preferredBank,
        bankSlug: dva.bank?.slug ? String(dva.bank.slug) : preferredBank,
        accountNumber: String(dva.account_number),
        accountName: dva.account_name ? String(dva.account_name) : params.fullName,
        status: 'active',
        message: 'Your Paystack virtual bank account is ready!',
      };
    }

    return {
      customerCode: customer.customerCode,
      dvaId: dva?.id !== undefined ? String(dva.id) : null,
      bankName: dva?.bank?.name ? String(dva.bank.name) : null,
      bankSlug: dva?.bank?.slug ? String(dva.bank.slug) : null,
      accountNumber: null,
      accountName: null,
      status: 'pending',
      message: 'Paystack accepted the request and is assigning your bank account number. Tap refresh shortly.',
    };
  } catch (err) {
    // Step 4: If direct create reports single-step assign required, try /dedicated_account/assign
    const errMsg = err instanceof Error ? err.message : '';
    if (isDvaUnavailableMessage(errMsg)) {
      throw new PaystackError(
        'Permanent NUBAN account numbers are not enabled on this Paystack business yet (Paystack requires an approved Registered Business with Dedicated Virtual Accounts activated). Use "Instant Fund with Paystack" below to pay by bank transfer right now.',
        422,
        true
      );
    }
    if (/single.?step|assign|validation/i.test(errMsg) && params.phone) {
      try {
        await paystackRequest('/dedicated_account/assign', {
          method: 'POST',
          body: {
            email: customer.email,
            first_name: firstName,
            last_name: lastName,
            phone: params.phone.trim().slice(0, 24),
            preferred_bank: preferredBank,
            country: 'NG',
          },
        });
      } catch (assignErr) {
        const assignMsg = assignErr instanceof Error ? assignErr.message : '';
        if (isDvaUnavailableMessage(assignMsg)) {
          throw new PaystackError(
            'Permanent NUBAN account numbers are not enabled on this Paystack business yet. Use "Instant Fund with Paystack" below to pay by bank transfer right now.',
            422,
            true
          );
        }
        throw assignErr;
      }
      return {
        customerCode: customer.customerCode,
        dvaId: null,
        bankName: null,
        bankSlug: preferredBank,
        accountNumber: null,
        accountName: null,
        status: 'pending',
        message:
          'Account assignment has been queued with Paystack. Once confirmed via webhook, your account number appears automatically.',
      };
    }
    throw err;
  }
}

/**
 * Initializes a Paystack hosted checkout payment (supports bank transfer, card, USSD, QR).
 */
export async function initializePaystackTransaction(params: {
  email: string;
  amountMajor: number;
  currency: string;
  reference: string;
  callbackUrl?: string;
  metadata?: Record<string, unknown>;
}): Promise<{ authorizationUrl: string; accessCode: string; reference: string }> {
  const amountMinor = Math.round(params.amountMajor * 100);
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 100) {
    throw new PaystackError('Minimum Paystack funding amount is 1 unit (e.g., ₦100 recommended).', 400);
  }

  const data = await paystackRequest<{
    authorization_url?: string;
    access_code?: string;
    reference?: string;
  }>('/transaction/initialize', {
    method: 'POST',
    body: {
      email: params.email.trim().toLowerCase(),
      amount: amountMinor,
      currency: params.currency.toUpperCase() || 'NGN',
      reference: params.reference,
      channels: ['bank_transfer', 'card', 'bank', 'ussd', 'qr'],
      ...(params.callbackUrl ? { callback_url: params.callbackUrl } : {}),
      ...(params.metadata ? { metadata: params.metadata } : {}),
    },
  });

  if (!data?.authorization_url || !data?.reference) {
    throw new PaystackError('Paystack did not return a payment link.', 502);
  }

  return {
    authorizationUrl: data.authorization_url,
    accessCode: data.access_code || '',
    reference: data.reference,
  };
}

/**
 * Verifies a Paystack transaction server-side by reference.
 */
export async function verifyPaystackTransactionByRef(reference: string): Promise<{
  verified: boolean;
  status: string;
  amountMajor: number;
  currency: string;
  channel: string;
  customerEmail?: string;
  customerCode?: string;
  metadata?: Record<string, unknown>;
}> {
  const data = await paystackRequest<{
    status?: string;
    amount?: number;
    currency?: string;
    channel?: string;
    customer?: { email?: string; customer_code?: string };
    metadata?: Record<string, unknown>;
  }>(`/transaction/verify/${encodeURIComponent(reference)}`, { method: 'GET' });

  const status = typeof data.status === 'string' ? data.status : 'unknown';
  const amountKobo = typeof data.amount === 'number' ? data.amount : 0;
  return {
    verified: status === 'success' && amountKobo > 0,
    status,
    amountMajor: amountKobo / 100,
    currency: typeof data.currency === 'string' ? data.currency.toUpperCase() : 'NGN',
    channel: typeof data.channel === 'string' ? data.channel : '',
    customerEmail: data.customer?.email,
    customerCode: data.customer?.customer_code,
    metadata: data.metadata,
  };
}
