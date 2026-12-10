const KEY = "aicam.session.v1";

export type SessionUser = {
  id: string;
  organizationId: string;
  name: string;
  email: string;
  role: string;
};

export type SessionOrg = {
  id: string;
  name: string;
  countryCode: string;
};

export type SessionBranch = {
  id: string;
  code: string;
  name: string;
};

export type Session = {
  accessToken: string;
  user: SessionUser;
  organization: SessionOrg;
  branches: SessionBranch[];
};

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Session;
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  localStorage.setItem(KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(KEY);
}
