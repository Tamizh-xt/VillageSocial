export type UserRole = 'admin' | 'user';

export interface User {
  id: string;
  name: string;
  username: string;
  password?: string;
  role: UserRole;
  village: string;
  ward?: string;
  avatar: string;
  hasCustomAvatar?: boolean;
  title: string;
  email?: string;
  phone?: string;
}

export type PostCategory = 'announcement' | 'news' | 'issues' | 'festivals';

export type PostType = 'regular' | 'poll' | 'important';

export interface PollOption {
  id: string;
  text: string;
  votesCount: number;
  voterIds: string[];
}

export type IssueStatus = 'open' | 'in-progress' | 'resolved';

export interface PostComment {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername?: string;
  authorRole: UserRole;
  authorAvatar: string;
  authorTitle: string;
  content: string;
  createdAt: string;
}

export interface MapCoordinates {
  latitude: number;
  longitude: number;
  x?: number;
  y?: number;
}

export interface VillagePost {
  id: string;
  title: string;
  content: string;
  category: PostCategory;
  postType?: PostType;
  pollOptions?: PollOption[];
  images?: string[];
  authorId: string;
  authorName: string;
  authorUsername?: string;
  authorRole: UserRole;
  authorTitle: string;
  authorAvatar: string;
  village: string;
  location: string;
  mapCoords?: MapCoordinates;
  createdAt: string;
  likesCount: number;
  likedBy: string[];
  commentsCount: number;
  comments?: PostComment[];
  status?: IssueStatus;
  eventDate?: string;
}

export type FilterCategory = 'all' | PostCategory;

export type NavigationTab = 'home' | 'map' | 'messages' | 'profile';

export interface ChatMessage {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  timestamp: string;
  isMe: boolean;
}

export interface ChatConversation {
  id: string;
  participantId: string;
  participantName: string;
  participantUsername?: string;
  participantRole: UserRole;
  participantAvatar: string;
  participantTitle: string;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
}

export interface ViewUserProfile {
  id: string;
  name: string;
  username?: string;
  role: UserRole;
  avatar: string;
  title: string;
  village?: string;
  ward?: string;
  phone?: string;
}
