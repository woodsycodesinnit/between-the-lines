import {
  DiscussionUser,
  IdentitySession,
  LoginCredentials,
} from '../entities/DiscussionIdentity';

export interface IdentityProvider {
  login(credentials: LoginCredentials): Promise<IdentitySession | undefined>;
  getUser(accessToken: string): Promise<DiscussionUser | undefined>;
  logout(accessToken: string): Promise<void>;
}
