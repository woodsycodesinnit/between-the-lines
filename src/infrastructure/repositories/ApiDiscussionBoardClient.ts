import {
  DiscussionComment,
  DiscussionPost,
  NewDiscussionComment,
  NewDiscussionPost,
} from '../../domain/entities/DiscussionPost';
import { DiscussionBoardClient } from '../../domain/repositories/DiscussionBoardClient';
import { fetchJson } from '../http/fetchJson';

export class ApiDiscussionBoardClient implements DiscussionBoardClient {
  constructor(private readonly apiBaseUrl: string | undefined) {}

  async listPosts(accessToken?: string): Promise<readonly DiscussionPost[]> {
    const payload = await fetchJson(
      this.getUrl('/api/discussions'),
      accessToken ? authRequest(accessToken) : undefined,
    );
    if (!isRecord(payload) || !Array.isArray(payload.posts) || !payload.posts.every(isDiscussionPost)) {
      throw new Error('The discussion service returned invalid posts.');
    }
    return payload.posts;
  }

  async createPost(
    input: Omit<NewDiscussionPost, 'author'>,
    accessToken: string,
  ): Promise<DiscussionPost> {
    const payload = await fetchJson(this.getUrl('/api/discussions'), jsonRequest(input, accessToken));
    if (!isDiscussionPost(payload)) {
      throw new Error('The discussion service returned an invalid post.');
    }
    return payload;
  }

  async addComment(
    postId: string,
    input: Omit<NewDiscussionComment, 'author'>,
    accessToken: string,
  ): Promise<DiscussionPost> {
    const payload = await fetchJson(
      this.getUrl(`/api/discussions/${encodeURIComponent(postId)}/comments`),
      jsonRequest(input, accessToken),
    );
    if (!isDiscussionPost(payload)) {
      throw new Error('The discussion service returned an invalid post.');
    }
    return payload;
  }

  async toggleVote(
    postId: string,
    accessToken: string,
  ): Promise<{ post: DiscussionPost; voted: boolean }> {
    const payload = await fetchJson(
      this.getUrl(`/api/discussions/${encodeURIComponent(postId)}/vote`),
      jsonRequest({}, accessToken),
    );
    if (
      !isRecord(payload)
      || !isDiscussionPost(payload.post)
      || typeof payload.voted !== 'boolean'
    ) {
      throw new Error('The discussion service returned an invalid vote response.');
    }
    return { post: payload.post, voted: payload.voted };
  }

  private getUrl(path: string): URL {
    if (!this.apiBaseUrl) {
      throw new Error('Set VITE_API_BASE_URL to the local API server address.');
    }
    return new URL(path, this.apiBaseUrl);
  }
}

function jsonRequest(body: unknown, accessToken: string): RequestInit {
  return {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(body),
  };
}

function authRequest(accessToken: string): RequestInit {
  return { headers: { Authorization: `Bearer ${accessToken}` } };
}

function isDiscussionPost(value: unknown): value is DiscussionPost {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.author === 'string'
    && typeof value.title === 'string'
    && typeof value.body === 'string'
    && typeof value.createdAt === 'string'
    && typeof value.score === 'number'
    && typeof value.viewerHasVoted === 'boolean'
    && Array.isArray(value.comments)
    && value.comments.every(isDiscussionComment);
}

function isDiscussionComment(value: unknown): value is DiscussionComment {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.author === 'string'
    && typeof value.body === 'string'
    && typeof value.createdAt === 'string';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
