import { randomUUID } from 'node:crypto';
import {
  DiscussionComment,
  DiscussionPost,
  NewDiscussionComment,
  NewDiscussionPost,
} from '../../src/domain/entities/DiscussionPost';
import { DiscussionRepository } from '../../src/domain/repositories/DiscussionRepository';

interface StoredPost extends Omit<DiscussionPost, 'viewerHasVoted' | 'comments'> {
  comments: DiscussionComment[];
  voterIds: Set<string>;
}

export class InMemoryDiscussionRepository implements DiscussionRepository {
  private readonly posts = new Map<string, StoredPost>();

  constructor(
    private readonly createId: () => string = randomUUID,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async listPosts(voterId: string): Promise<readonly DiscussionPost[]> {
    return [...this.posts.values()]
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .map((post) => this.toDiscussionPost(post, voterId));
  }

  async createPost(input: NewDiscussionPost): Promise<DiscussionPost> {
    const post: StoredPost = {
      id: this.createId(),
      author: input.author,
      title: input.title,
      body: input.body,
      createdAt: this.now().toISOString(),
      score: 0,
      comments: [],
      voterIds: new Set(),
    };
    this.posts.set(post.id, post);
    return this.toDiscussionPost(post);
  }

  async addComment(
    postId: string,
    input: NewDiscussionComment,
    voterId: string,
  ): Promise<DiscussionPost | undefined> {
    const post = this.posts.get(postId);
    if (!post) {
      return undefined;
    }

    const comment: DiscussionComment = {
      id: this.createId(),
      author: input.author,
      body: input.body,
      createdAt: this.now().toISOString(),
    };
    post.comments.push(comment);
    return this.toDiscussionPost(post, voterId);
  }

  async toggleVote(
    postId: string,
    voterId: string,
  ): Promise<{ post: DiscussionPost; voted: boolean } | undefined> {
    const post = this.posts.get(postId);
    if (!post) {
      return undefined;
    }

    const voted = !post.voterIds.has(voterId);
    if (voted) {
      post.voterIds.add(voterId);
      post.score += 1;
    } else {
      post.voterIds.delete(voterId);
      post.score -= 1;
    }

    return { post: this.toDiscussionPost(post, voterId), voted };
  }

  private toDiscussionPost(post: StoredPost, voterId = ''): DiscussionPost {
    const { voterIds, ...storedPost } = post;
    return {
      ...storedPost,
      comments: [...storedPost.comments],
      viewerHasVoted: voterIds.has(voterId),
    };
  }
}
