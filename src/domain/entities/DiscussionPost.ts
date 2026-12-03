export interface DiscussionComment {
  id: string;
  author: string;
  body: string;
  createdAt: string;
}

export interface DiscussionPost {
  id: string;
  author: string;
  title: string;
  body: string;
  createdAt: string;
  score: number;
  viewerHasVoted: boolean;
  comments: readonly DiscussionComment[];
}

export interface NewDiscussionPost {
  author: string;
  title: string;
  body: string;
}

export interface NewDiscussionComment {
  author: string;
  body: string;
}
