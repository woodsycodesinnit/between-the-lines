import {
  DiscussionUser,
  IdentitySession,
  LoginCredentials,
} from '../../domain/entities/DiscussionIdentity';
import { IdentityProvider } from '../../domain/repositories/IdentityProvider';
import { fetchJson } from '../http/fetchJson';

export class ApiIdentityProvider implements IdentityProvider {
  constructor(private readonly apiBaseUrl: string | undefined) {}

  async login(credentials: LoginCredentials): Promise<IdentitySession> {
    const payload = await fetchJson(
      this.getUrl('/api/auth/login'),
      jsonRequest(credentials),
    );
    if (
      !isRecord(payload)
      || typeof payload.accessToken !== 'string'
      || !isDiscussionUser(payload.user)
    ) {
      throw new Error('The identity service returned an invalid login response.');
    }
    return { accessToken: payload.accessToken, user: payload.user };
  }

  async getUser(accessToken: string): Promise<DiscussionUser> {
    const payload = await fetchJson(
      this.getUrl('/api/auth/me'),
      authRequest('GET', accessToken),
    );
    if (!isRecord(payload) || !isDiscussionUser(payload.user)) {
      throw new Error('The identity service returned an invalid user.');
    }
    return payload.user;
  }

  async logout(accessToken: string): Promise<void> {
    const payload = await fetchJson(
      this.getUrl('/api/auth/logout'),
      authRequest('POST', accessToken),
    );
    if (!isRecord(payload) || payload.success !== true) {
      throw new Error('The identity service could not end the demo session.');
    }
  }

  private getUrl(path: string): URL {
    if (!this.apiBaseUrl) {
      throw new Error('Set VITE_API_BASE_URL to the local API server address.');
    }
    return new URL(path, this.apiBaseUrl);
  }
}

function jsonRequest(body: unknown): RequestInit {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

function authRequest(method: 'GET' | 'POST', accessToken: string): RequestInit {
  return {
    method,
    headers: { Authorization: `Bearer ${accessToken}` },
  };
}

function isDiscussionUser(value: unknown): value is DiscussionUser {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.username === 'string'
    && typeof value.displayName === 'string';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
