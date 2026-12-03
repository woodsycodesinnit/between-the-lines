import { Router } from 'express';
import { LoginCredentials } from '../../src/domain/entities/DiscussionIdentity';
import { IdentityProvider } from '../../src/domain/repositories/IdentityProvider';

export function createIdentityRouter(identityProvider: IdentityProvider): Router {
  const router = Router();

  router.post('/login', async (request, response) => {
    const credentials = readCredentials(request.body);
    if (!credentials) {
      response.status(400).json({ message: 'Enter a username and password.' });
      return;
    }

    const session = await identityProvider.login(credentials);
    if (!session) {
      response.status(401).json({ message: 'Username or password is incorrect.' });
      return;
    }
    response.json(session);
  });

  router.get('/me', async (request, response) => {
    const accessToken = readBearerToken(request.get('authorization'));
    const user = accessToken ? await identityProvider.getUser(accessToken) : undefined;
    if (!user) {
      response.status(401).json({ message: 'Your demo login has expired. Please sign in again.' });
      return;
    }
    response.json({ user });
  });

  router.post('/logout', async (request, response) => {
    const accessToken = readBearerToken(request.get('authorization'));
    if (!accessToken) {
      response.status(401).json({ message: 'You are not signed in.' });
      return;
    }
    await identityProvider.logout(accessToken);
    response.json({ success: true });
  });

  return router;
}

function readCredentials(value: unknown): LoginCredentials | undefined {
  if (!isRecord(value) || typeof value.username !== 'string' || typeof value.password !== 'string') {
    return undefined;
  }

  const username = value.username.trim();
  return username.length > 0
    && username.length <= 40
    && value.password.length > 0
    && value.password.length <= 128
    ? { username, password: value.password }
    : undefined;
}

export function readBearerToken(value: string | undefined): string | undefined {
  const match = value?.match(/^Bearer\s+([^\s]+)$/i);
  return match?.[1];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
