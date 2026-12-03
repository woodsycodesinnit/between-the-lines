import { DiscussionPost, NewDiscussionComment, NewDiscussionPost } from '../entities/DiscussionPost';

export interface DiscussionBoardClient {
  listPosts(accessToken?: string): Promise<readonly DiscussionPost[]>;
  createPost(
    input: Omit<NewDiscussionPost, 'author'>,
    accessToken: string,
  ): Promise<DiscussionPost>;
  addComment(
    postId: string,
    input: Omit<NewDiscussionComment, 'author'>,
    accessToken: string,
  ): Promise<DiscussionPost>;
  toggleVote(
    postId: string,
    accessToken: string,
  ): Promise<{ post: DiscussionPost; voted: boolean }>;
}
