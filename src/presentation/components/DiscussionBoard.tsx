import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { DiscussionPost } from '../../domain/entities/DiscussionPost';
import { IdentitySession } from '../../domain/entities/DiscussionIdentity';
import { DiscussionBoardClient } from '../../domain/repositories/DiscussionBoardClient';
import { IdentityProvider } from '../../domain/repositories/IdentityProvider';
import { HttpResponseError } from '../../infrastructure/http/fetchJson';

interface Props {
  boardClient: DiscussionBoardClient;
  identityProvider: IdentityProvider;
}

type SortMode = 'new' | 'top';

interface StoredSession {
  session?: IdentitySession;
  warning?: string;
}

const sessionStorageKey = 'between-the-lines-demo-session';

export function DiscussionBoard({ boardClient, identityProvider }: Props) {
  const [storedSession] = useState<StoredSession>(loadStoredSession);
  const [session, setSession] = useState<IdentitySession>();
  const [isIdentityLoading, setIsIdentityLoading] = useState(Boolean(storedSession.session));
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [posts, setPosts] = useState<readonly DiscussionPost[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [sortMode, setSortMode] = useState<SortMode>('new');
  const [isLoading, setIsLoading] = useState(true);
  const [reloadCount, setReloadCount] = useState(0);
  const [busyAction, setBusyAction] = useState<string>();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState(storedSession.warning);

  useEffect(() => {
    let active = true;
    const savedSession = storedSession.session;
    if (!savedSession) {
      setIsIdentityLoading(false);
      return () => {
        active = false;
      };
    }

    identityProvider.getUser(savedSession.accessToken)
      .then((user) => {
        if (active) {
          if (!user) {
            throw new Error('The saved sign-in is no longer valid.');
          }
          setSession({ accessToken: savedSession.accessToken, user });
        }
      })
      .catch(() => {
        if (active) {
          clearStoredSession();
          setNotice('Could not restore the saved sign-in. Please log in again.');
        }
      })
      .finally(() => {
        if (active) {
          setIsIdentityLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [identityProvider, storedSession]);

  useEffect(() => {
    if (isIdentityLoading) {
      return;
    }

    let active = true;
    setIsLoading(true);
    setError(undefined);

    boardClient.listPosts(session?.accessToken)
      .then((result) => {
        if (active) {
          setPosts(result);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          handleBoardError(cause);
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [boardClient, isIdentityLoading, reloadCount, session?.accessToken]);

  const sortedPosts = useMemo(
    () => [...posts].sort((left, right) => (
      sortMode === 'top'
        ? right.score - left.score || compareDates(right.createdAt, left.createdAt)
        : compareDates(right.createdAt, left.createdAt)
    )),
    [posts, sortMode],
  );

  function handleBoardError(cause: unknown) {
    if (session && cause instanceof HttpResponseError && cause.status === 401) {
      setSession(undefined);
      setNotice(clearStoredSession()
        ? 'Your demo login expired. Please log in again.'
        : 'Your demo login expired, but this browser could not clear the saved session.');
    }
    setError(errorMessage(cause));
  }

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusyAction('login');
    setError(undefined);
    try {
      const newSession = await identityProvider.login({ username: username.trim(), password });
      if (!newSession) {
        throw new Error('Username or password is incorrect.');
      }
      setSession(newSession);
      setUsername('');
      setPassword('');
      setNotice(saveSession(newSession)
        ? undefined
        : 'You are signed in, but this browser could not save the session for next time.');
    } catch (cause: unknown) {
      setError(errorMessage(cause));
    } finally {
      setBusyAction(undefined);
    }
  }

  async function logout() {
    if (!session) {
      return;
    }
    setBusyAction('logout');
    setError(undefined);
    try {
      await identityProvider.logout(session.accessToken);
      setSession(undefined);
      setNotice(clearStoredSession()
        ? undefined
        : 'You are signed out, but this browser could not clear the saved session.');
    } catch (cause: unknown) {
      handleBoardError(cause);
    } finally {
      setBusyAction(undefined);
    }
  }

  async function submitPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) {
      setError('Log in with a demo account before posting.');
      return;
    }
    const newPostTitle = title.trim();
    const newPostBody = body.trim();
    if (!newPostTitle || !newPostBody) {
      setError('Add a title and some post text before submitting.');
      return;
    }

    setBusyAction('new-post');
    setError(undefined);
    try {
      const post = await boardClient.createPost({
        title: newPostTitle,
        body: newPostBody,
      }, session.accessToken);
      setPosts((currentPosts) => [post, ...currentPosts]);
      setTitle('');
      setBody('');
    } catch (cause: unknown) {
      handleBoardError(cause);
    } finally {
      setBusyAction(undefined);
    }
  }

  async function toggleVote(postId: string) {
    if (!session) {
      return;
    }
    setBusyAction(`vote-${postId}`);
    setError(undefined);
    try {
      const result = await boardClient.toggleVote(postId, session.accessToken);
      setPosts((currentPosts) => replacePost(currentPosts, result.post));
    } catch (cause: unknown) {
      handleBoardError(cause);
    } finally {
      setBusyAction(undefined);
    }
  }

  async function submitComment(event: FormEvent<HTMLFormElement>, postId: string) {
    event.preventDefault();
    if (!session) {
      setError('Log in with a demo account before replying.');
      return;
    }
    const commentBody = (commentDrafts[postId] ?? '').trim();
    if (!commentBody) {
      setError('Enter a comment before replying.');
      return;
    }

    setBusyAction(`comment-${postId}`);
    setError(undefined);
    try {
      const post = await boardClient.addComment(postId, { body: commentBody }, session.accessToken);
      setPosts((currentPosts) => replacePost(currentPosts, post));
      setCommentDrafts((currentDrafts) => ({ ...currentDrafts, [postId]: '' }));
    } catch (cause: unknown) {
      handleBoardError(cause);
    } finally {
      setBusyAction(undefined);
    }
  }

  return (
    <section className="discussion-section" id="discussion" aria-labelledby="discussion-heading">
      <div className="discussion-heading">
        <div>
          <p className="eyebrow">COMMUNITY</p>
          <h2 id="discussion-heading">Gameweek discussion</h2>
          <p className="picker-subtitle">
            Share a punt, ask for a second opinion, or compare your picks with other managers.
          </p>
        </div>
        <div className="discussion-board-actions">
          <label className="discussion-sort">
            Sort by
            <select value={sortMode} onChange={(event) => setSortMode(event.currentTarget.value as SortMode)}>
              <option value="new">New</option>
              <option value="top">Top</option>
            </select>
          </label>
          <button
            type="button"
            className="button button-secondary"
            disabled={isLoading || isIdentityLoading}
            onClick={() => setReloadCount((count) => count + 1)}
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="discussion-auth">
        {session ? (
          <>
            <p>Signed in as <strong>{session.user.displayName}</strong></p>
            <button
              type="button"
              className="button button-secondary"
              disabled={busyAction === 'logout'}
              onClick={() => void logout()}
            >
              {busyAction === 'logout' ? 'Signing out…' : 'Log out'}
            </button>
          </>
        ) : (
          <form onSubmit={(event) => void submitLogin(event)}>
            <h3>{isIdentityLoading ? 'Restoring your demo login…' : 'Log in to join the discussion'}</h3>
            <div className="discussion-login-fields">
              <label>
                Username
                <input
                  autoComplete="username"
                  required
                  maxLength={40}
                  value={username}
                  onChange={(event) => setUsername(event.currentTarget.value)}
                />
              </label>
              <label>
                Password
                <input
                  autoComplete="current-password"
                  required
                  maxLength={128}
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.currentTarget.value)}
                />
              </label>
              <button
                type="submit"
                className="button button-add"
                disabled={isIdentityLoading || busyAction === 'login'}
              >
                {busyAction === 'login' ? 'Signing in…' : 'Log in'}
              </button>
            </div>
            <p className="discussion-demo-credentials">
              Demo accounts: <code>manager1 / fpldemo1</code> and <code>manager2 / fpldemo2</code>
            </p>
          </form>
        )}
      </div>

      {session ? (
        <form className="discussion-composer" onSubmit={(event) => void submitPost(event)}>
          <label>
            Post title
            <input
              required
              maxLength={120}
              placeholder="e.g. Is Barnes a good differential this week?"
              value={title}
              onChange={(event) => setTitle(event.currentTarget.value)}
            />
          </label>
          <label>
            Your post
            <textarea
              required
              maxLength={3000}
              rows={3}
              placeholder="Share your reasoning or ask the community..."
              value={body}
              onChange={(event) => setBody(event.currentTarget.value)}
            />
          </label>
          <div className="discussion-submit-row">
            <span>Posting as {session.user.displayName}</span>
            <button type="submit" className="button button-add" disabled={busyAction === 'new-post'}>
              {busyAction === 'new-post' ? 'Posting…' : 'Post to discussion'}
            </button>
          </div>
        </form>
      ) : (
        <p className="discussion-notice">Log in with a demo account to post, comment, or vote. You can browse the board without signing in.</p>
      )}

      {notice && <p className="discussion-notice" role="status">{notice}</p>}
      {error && (
        <div className="discussion-error" role="alert">
          <span>{error}</span>
          {!isLoading && posts.length === 0 && (
            <button type="button" className="button button-secondary" onClick={() => setReloadCount((count) => count + 1)}>
              Retry
            </button>
          )}
        </div>
      )}
      {isLoading && posts.length === 0 && <div className="state-panel">Loading the discussion…</div>}
      {!isLoading && posts.length === 0 && !error && (
        <div className="discussion-empty">No posts yet. Start the Gameweek conversation.</div>
      )}

      <div className="discussion-post-list">
        {sortedPosts.map((post) => (
          <article className="discussion-post" key={post.id}>
            <div className="discussion-vote">
              <button
                type="button"
                aria-label={`${post.viewerHasVoted ? 'Remove upvote from' : 'Upvote'} ${post.title}`}
                aria-pressed={post.viewerHasVoted}
                className={post.viewerHasVoted ? 'is-voted' : ''}
                disabled={!session || busyAction === `vote-${post.id}`}
                title={!session ? 'Log in to upvote' : undefined}
                onClick={() => void toggleVote(post.id)}
              >
                ▲
              </button>
              <strong>{post.score}</strong>
            </div>
            <div className="discussion-post-content">
              <div className="discussion-post-meta">
                <span>Posted by <strong>{post.author}</strong></span>
                <time dateTime={post.createdAt}>{formatRelativeDate(post.createdAt)}</time>
              </div>
              <h3>{post.title}</h3>
              <p className="discussion-post-body">{post.body}</p>
              <details className="discussion-comments">
                <summary>{post.comments.length} {post.comments.length === 1 ? 'comment' : 'comments'} · Reply</summary>
                {post.comments.length > 0 && (
                  <ul>
                    {post.comments.map((comment) => (
                      <li key={comment.id}>
                        <div className="discussion-post-meta">
                          <strong>{comment.author}</strong>
                          <time dateTime={comment.createdAt}>{formatRelativeDate(comment.createdAt)}</time>
                        </div>
                        <p>{comment.body}</p>
                      </li>
                    ))}
                  </ul>
                )}
                {session ? (
                  <form onSubmit={(event) => void submitComment(event, post.id)}>
                    <textarea
                      required
                      maxLength={1500}
                      rows={2}
                      aria-label={`Reply to ${post.title}`}
                      placeholder="Write a reply..."
                      value={commentDrafts[post.id] ?? ''}
                      onChange={(event) => {
                        const commentBody = event.currentTarget.value;
                        setCommentDrafts((currentDrafts) => ({
                          ...currentDrafts,
                          [post.id]: commentBody,
                        }));
                      }}
                    />
                    <button
                      type="submit"
                      className="button button-secondary"
                      disabled={busyAction === `comment-${post.id}`}
                    >
                      {busyAction === `comment-${post.id}` ? 'Replying…' : 'Reply'}
                    </button>
                  </form>
                ) : (
                  <p className="discussion-login-prompt">Log in to reply.</p>
                )}
              </details>
            </div>
          </article>
        ))}
      </div>

      <p className="discussion-prototype-note">
        Prototype board: posts and votes are shared through this API process’s memory and reset when it restarts.
        Demo accounts are temporary and do not provide production-grade authentication.
      </p>
    </section>
  );
}

function loadStoredSession(): StoredSession {
  try {
    const savedValue = window.localStorage.getItem(sessionStorageKey);
    if (!savedValue) {
      return {};
    }
    const value: unknown = JSON.parse(savedValue);
    if (
      isRecord(value)
      && typeof value.accessToken === 'string'
      && isRecord(value.user)
      && typeof value.user.id === 'string'
      && typeof value.user.username === 'string'
      && typeof value.user.displayName === 'string'
    ) {
      return {
        session: {
          accessToken: value.accessToken,
          user: {
            id: value.user.id,
            username: value.user.username,
            displayName: value.user.displayName,
          },
        },
      };
    }
    window.localStorage.removeItem(sessionStorageKey);
    return { warning: 'The saved sign-in was invalid and has been cleared.' };
  } catch {
    return { warning: 'Browser storage is unavailable; your sign-in will not persist after reload.' };
  }
}

function saveSession(session: IdentitySession): boolean {
  try {
    window.localStorage.setItem(sessionStorageKey, JSON.stringify(session));
    return true;
  } catch {
    return false;
  }
}

function clearStoredSession(): boolean {
  try {
    window.localStorage.removeItem(sessionStorageKey);
    return true;
  } catch {
    return false;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function replacePost(
  posts: readonly DiscussionPost[],
  replacement: DiscussionPost,
): readonly DiscussionPost[] {
  return posts.map((post) => post.id === replacement.id ? replacement : post);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'The discussion request could not be completed.';
}

function compareDates(left: string, right: string): number {
  return Date.parse(left) - Date.parse(right);
}

function formatRelativeDate(value: string): string {
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) {
    return 'recently';
  }

  const hoursAgo = Math.max(0, Math.floor((Date.now() - timestamp) / 3_600_000));
  if (hoursAgo < 1) {
    return 'just now';
  }
  if (hoursAgo < 24) {
    return `${hoursAgo}h ago`;
  }
  const daysAgo = Math.floor(hoursAgo / 24);
  return `${daysAgo}d ago`;
}
