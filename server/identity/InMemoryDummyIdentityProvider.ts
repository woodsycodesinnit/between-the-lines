import { randomUUID } from 'node:crypto';
import {
  DiscussionUser,
  IdentitySession,
  LoginCredentials,
} from '../../src/domain/entities/DiscussionIdentity';
import { IdentityProvider } from '../../src/domain/repositories/IdentityProvider';

interface DemoAccount {
  user: DiscussionUser;
  password: string;
}

const demoAccounts: readonly DemoAccount[] = [
  {
    user: { id: 'demo-manager-1', username: 'manager1', displayName: 'Manager One' },
    password: 'fpldemo1',
  },
  {
    user: { id: 'demo-manager-2', username: 'manager2', displayName: 'Manager Two' },
    password: 'fpldemo2',
  },
];

export class InMemoryDummyIdentityProvider implements IdentityProvider {
  private readonly accountsByUsername = new Map(
    demoAccounts.map((account) => [account.user.username, account]),
  );
  private readonly sessions = new Map<string, DiscussionUser>();

  async login(credentials: LoginCredentials): Promise<IdentitySession | undefined> {
    const account = this.accountsByUsername.get(credentials.username.trim().toLowerCase());
    if (!account || account.password !== credentials.password) {
      return undefined;
    }

    const accessToken = randomUUID();
    const user = { ...account.user };
    this.sessions.set(accessToken, user);
    return { accessToken, user };
  }

  async getUser(accessToken: string): Promise<DiscussionUser | undefined> {
    const user = this.sessions.get(accessToken);
    return user ? { ...user } : undefined;
  }

  async logout(accessToken: string): Promise<void> {
    this.sessions.delete(accessToken);
  }
}
