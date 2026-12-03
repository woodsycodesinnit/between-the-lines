import { Router } from 'express';
import type { Request, Response } from 'express';
import { DiscussionUser } from '../../src/domain/entities/DiscussionIdentity';
import {
  NewDiscussionComment,
  NewDiscussionPost,
} from '../../src/domain/entities/DiscussionPost';
import { DiscussionRepository } from '../../src/domain/repositories/DiscussionRepository';
import { IdentityProvider } from '../../src/domain/repositories/IdentityProvider';
import { readBearerToken } from '../identity/createIdentityRouter';

const titleMaxLength = 120;
const postBodyMaxLength = 3000;
const commentMaxLength = 1500;

export function createDiscussionRouter(
  repository: DiscussionRepository,
  identityProvider: IdentityProvider,
): Router {
  const router = Router();

  router.get('/', async (request, response) => {
    const accessToken = readBearerToken(request.get('authorization'));
    const user = accessToken ? await identityProvider.getUser(accessToken) : undefined;
    if (accessToken && !user) {
      response.status(401).json({ message: 'Your demo login has expired. Please sign in again.' });
      return;
    }

    response.json({ posts: await repository.listPosts(user?.id ?? '') });
  });

  router.post('/', async (request, response) => {
    const user = await requireUser(request, response, identityProvider);
    if (!user) {
      return;
    }
    const post = readNewPost(request.body);
    if (!post) {
      response.status(400).json({
        message: `Provide a title (max ${titleMaxLength} characters) and post text (max ${postBodyMaxLength} characters).`,
      });
      return;
    }

    response.status(201).json(await repository.createPost({
      ...post,
      author: user.displayName,
    }));
  });

  router.post('/:postId/comments', async (request, response) => {
    const user = await requireUser(request, response, identityProvider);
    if (!user) {
      return;
    }
    const comment = readNewComment(request.body);
    if (!comment) {
      response.status(400).json({
        message: `Provide a comment (max ${commentMaxLength} characters).`,
      });
      return;
    }

    const post = await repository.addComment(request.params.postId, {
      ...comment,
      author: user.displayName,
    }, user.id);
    if (!post) {
      response.status(404).json({ message: 'That discussion post no longer exists.' });
      return;
    }
    response.status(201).json(post);
  });

  router.post('/:postId/vote', async (request, response) => {
    const user = await requireUser(request, response, identityProvider);
    if (!user) {
      return;
    }

    const result = await repository.toggleVote(request.params.postId, user.id);
    if (!result) {
      response.status(404).json({ message: 'That discussion post no longer exists.' });
      return;
    }
    response.json(result);
  });

  return router;
}

function readNewPost(value: unknown): Omit<NewDiscussionPost, 'author'> | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const title = readText(value.title, titleMaxLength);
  const body = readText(value.body, postBodyMaxLength);
  return title && body ? { title, body } : undefined;
}

function readNewComment(value: unknown): Omit<NewDiscussionComment, 'author'> | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const body = readText(value.body, commentMaxLength);
  return body ? { body } : undefined;
}

function readText(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const text = value.trim();
  return text.length > 0 && text.length <= maxLength ? text : undefined;
}

async function requireUser(
  request: Request,
  response: Response,
  identityProvider: IdentityProvider,
): Promise<DiscussionUser | undefined> {
  const accessToken = readBearerToken(request.get('authorization'));
  const user = accessToken ? await identityProvider.getUser(accessToken) : undefined;
  if (!user) {
    response.status(401).json({ message: 'Sign in with a demo account to post, comment, or vote.' });
    return undefined;
  }
  return user;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
