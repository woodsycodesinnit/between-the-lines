import {
  DiscussionPost,
  NewDiscussionComment,
  NewDiscussionPost,
} from '../entities/DiscussionPost';

export interface DiscussionRepository {
  listPosts(voterId: string): Promise<readonly DiscussionPost[]>;
  createPost(input: NewDiscussionPost): Promise<DiscussionPost>;
  addComment(
    postId: string,
    input: NewDiscussionComment,
    voterId: string,
  ): Promise<DiscussionPost | undefined>;
  toggleVote(
    postId: string,
    voterId: string,
  ): Promise<{ post: DiscussionPost; voted: boolean } | undefined>;
}
