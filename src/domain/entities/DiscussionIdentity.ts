export interface DiscussionUser {
  id: string;
  username: string;
  displayName: string;
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface IdentitySession {
  accessToken: string;
  user: DiscussionUser;
}
