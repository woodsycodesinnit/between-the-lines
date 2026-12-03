import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DiscussionPost } from '../../src/domain/entities/DiscussionPost';
import { InMemoryDiscussionRepository } from '../../server/discussions/InMemoryDiscussionRepository';
import { createDiscussionRouter } from '../../server/discussions/createDiscussionRouter';
import { InMemoryDummyIdentityProvider } from '../../server/identity/InMemoryDummyIdentityProvider';
import { createIdentityRouter } from '../../server/identity/createIdentityRouter';

describe('demo identity and discussion routes', () => {
  let server: Server;
  let baseUrl: string;

  beforeEach(async () => {
    const app = express();
    const identityProvider = new InMemoryDummyIdentityProvider();
    app.use(express.json());
    app.use('/api/auth', createIdentityRouter(identityProvider));
    app.use(
      '/api/discussions',
      createDiscussionRouter(new InMemoryDiscussionRepository(), identityProvider),
    );
    server = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  });

  it('requires a valid demo session for writing and uses its display name', async () => {
    const rejectedPost = await fetch(`${baseUrl}/api/discussions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'No login', body: 'This should be rejected.' }),
    });
    expect(rejectedPost.status).toBe(401);

    const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'manager1', password: 'fpldemo1' }),
    });
    expect(loginResponse.status).toBe(200);
    const login = await loginResponse.json() as { accessToken: string };

    const createResponse = await fetch(`${baseUrl}/api/discussions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${login.accessToken}`,
      },
      body: JSON.stringify({
        author: 'Forged author',
        title: 'Captaincy',
        body: 'Who would you captain?',
      }),
    });
    expect(createResponse.status).toBe(201);
    const post = await createResponse.json() as DiscussionPost;
    expect(post.author).toBe('Manager One');

    const rejectedComment = await fetch(`${baseUrl}/api/discussions/${post.id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: 'No login.' }),
    });
    expect(rejectedComment.status).toBe(401);

    const commentResponse = await fetch(`${baseUrl}/api/discussions/${post.id}/comments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${login.accessToken}`,
      },
      body: JSON.stringify({ body: 'I would go with Barnes.' }),
    });
    expect(commentResponse.status).toBe(201);
    expect(await commentResponse.json()).toMatchObject({
      author: 'Manager One',
      comments: [{ author: 'Manager One', body: 'I would go with Barnes.' }],
    });

    const voteResponse = await fetch(`${baseUrl}/api/discussions/${post.id}/vote`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${login.accessToken}` },
    });
    expect(voteResponse.status).toBe(200);

    const signedInPosts = await fetch(`${baseUrl}/api/discussions`, {
      headers: { Authorization: `Bearer ${login.accessToken}` },
    });
    expect(await signedInPosts.json()).toMatchObject({
      posts: [{ id: post.id, viewerHasVoted: true }],
    });
  });

  it('invalidates in-memory sessions when the identity provider restarts', async () => {
    const identityProvider = new InMemoryDummyIdentityProvider();
    const session = await identityProvider.login({ username: 'manager2', password: 'fpldemo2' });
    if (!session) {
      throw new Error('The valid demo credentials did not create a session.');
    }

    const restartedProvider = new InMemoryDummyIdentityProvider();
    await expect(restartedProvider.getUser(session.accessToken)).resolves.toBeUndefined();
  });
});
