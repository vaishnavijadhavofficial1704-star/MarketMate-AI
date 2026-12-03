const ACCOUNTS_KEY = 'marketmate_local_accounts_v1';
const SESSION_KEY = 'marketmate_local_session_v1';

export interface LocalAccountRecord {
  uid: string;
  email: string;
  displayName: string;
  saltHex: string;
  hashHex: string;
  createdAt: string;
}

export interface LocalSession {
  uid: string;
  email: string;
  displayName: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i += 1) {
    arr[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
}

async function hashPassword(password: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const saltBytes = hexToBytes(saltHex);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

export function generateValidId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'id';
  const rand = new Uint8Array(6);
  crypto.getRandomValues(rand);
  return `${cleanPrefix}_${Date.now()}_${bytesToHex(rand)}`;
}

function readAccounts(): LocalAccountRecord[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: LocalAccountRecord[]): void {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export function getActiveLocalSession(): LocalSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.uid === 'string' && typeof parsed.email === 'string') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function registerLocalUser(
  email: string,
  password: string,
  displayName: string
): Promise<LocalSession> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = displayName.trim();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  if (!cleanName) {
    throw new Error('Please enter your name or team name.');
  }

  const accounts = readAccounts();
  if (accounts.some((a) => a.email === cleanEmail)) {
    throw new Error('An account with this email already exists on this device.');
  }

  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const saltHex = bytesToHex(saltBytes);
  const hashHex = await hashPassword(password, saltHex);
  const uid = generateValidId('local');

  const record: LocalAccountRecord = {
    uid,
    email: cleanEmail,
    displayName: cleanName,
    saltHex,
    hashHex,
    createdAt: new Date().toISOString(),
  };

  accounts.push(record);
  writeAccounts(accounts);

  const session: LocalSession = { uid, email: cleanEmail, displayName: cleanName };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export async function loginLocalUser(email: string, password: string): Promise<LocalSession> {
  const cleanEmail = email.trim().toLowerCase();
  const accounts = readAccounts();
  const found = accounts.find((a) => a.email === cleanEmail);
  if (!found) {
    throw new Error('No local account found for that email on this device.');
  }
  const hashHex = await hashPassword(password, found.saltHex);
  if (hashHex !== found.hashHex) {
    throw new Error('Incorrect password. Please try again.');
  }
  const session: LocalSession = {
    uid: found.uid,
    email: found.email,
    displayName: found.displayName,
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export async function changeLocalPassword(
  uid: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  if (newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters.');
  }
  const accounts = readAccounts();
  const idx = accounts.findIndex((a) => a.uid === uid);
  if (idx === -1) {
    throw new Error('Local account not found.');
  }
  const currentHash = await hashPassword(currentPassword, accounts[idx].saltHex);
  if (currentHash !== accounts[idx].hashHex) {
    throw new Error('Current password is incorrect.');
  }
  const newSaltBytes = new Uint8Array(16);
  crypto.getRandomValues(newSaltBytes);
  const newSaltHex = bytesToHex(newSaltBytes);
  const newHashHex = await hashPassword(newPassword, newSaltHex);
  accounts[idx] = { ...accounts[idx], saltHex: newSaltHex, hashHex: newHashHex };
  writeAccounts(accounts);
}

export function updateLocalDisplayName(uid: string, displayName: string): void {
  const cleanName = displayName.trim().slice(0, 120);
  if (!cleanName) return;
  const accounts = readAccounts();
  const idx = accounts.findIndex((a) => a.uid === uid);
  if (idx !== -1) {
    accounts[idx] = { ...accounts[idx], displayName: cleanName };
    writeAccounts(accounts);
  }
  const session = getActiveLocalSession();
  if (session && session.uid === uid) {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ ...session, displayName: cleanName }));
  }
}

export function deleteLocalAccount(uid: string): void {
  const accounts = readAccounts().filter((a) => a.uid !== uid);
  writeAccounts(accounts);
  localStorage.removeItem(`marketmate_local_data_${uid}`);
  const session = getActiveLocalSession();
  if (session && session.uid === uid) {
    localStorage.removeItem(SESSION_KEY);
  }
}

export function logoutLocalUser(): void {
  localStorage.removeItem(SESSION_KEY);
}
