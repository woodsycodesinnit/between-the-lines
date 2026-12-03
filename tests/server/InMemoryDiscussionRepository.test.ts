import { describe, expect, it } from 'vitest';
import { InMemoryDiscussionRepository } from '../../server/discussions/InMemoryDiscussionRepository';

describe('in-memory discussion repository', () => {
  it('creates posts, adds comments, and toggles per-reader votes', async () => {
    let id = 0;
    const repository = new InMemoryDiscussionRepository(
      () => `id-${++id}`,
      () => new Date('2026-12-03T12:00:00.000Z'),
    );
    const created = await repository.createPost({
      author: 'Fan',
      title: 'Who is your captain?',
      body: 'Looking at Newcastle options this week.',
    });

    expect(created).toMatchObject({
      id: 'id-1',
      score: 0,
      viewerHasVoted: false,
      comments: [],
    });

    const voted = await repository.toggleVote(created.id, 'reader-1');
    expect(voted).toMatchObject({ voted: true, post: { score: 1, viewerHasVoted: true } });
    expect(await repository.listPosts('reader-2')).toMatchObject([
      { id: 'id-1', score: 1, viewerHasVoted: false },
    ]);

    const commented = await repository.addComment(
      created.id,
      { author: 'Another fan', body: 'I would go with Barnes.' },
      'reader-1',
    );
    expect(commented?.comments).toHaveLength(1);
    expect(commented?.comments[0].body).toBe('I would go with Barnes.');

    const unvoted = await repository.toggleVote(created.id, 'reader-1');
    expect(unvoted).toMatchObject({ voted: false, post: { score: 0, viewerHasVoted: false } });
  });

  it('returns undefined when a post cannot be found', async () => {
    const repository = new InMemoryDiscussionRepository();

    await expect(repository.addComment('missing', { author: 'Fan', body: 'Hello' }, 'reader'))
      .resolves.toBeUndefined();
    await expect(repository.toggleVote('missing', 'reader')).resolves.toBeUndefined();
  });
});
