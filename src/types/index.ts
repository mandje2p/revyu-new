export interface Game {
  id: string;
  name: string;
  type: 'spin-wheel' | 'scratch-card' | 'quiz';
  status: 'active' | 'inactive' | 'ended';
  createdAt: string;
  scans: number;
  reviews: number;
  settings: GameSettings;
}

export interface GameSettings {
  title: string;
  description: string;
  prizes: Prize[];
  reviewPrompt: string;
  businessInfo: BusinessInfo;
}

export interface Prize {
  id: string;
  name: string;
  probability: number;
  color: string;
}

export interface BusinessInfo {
  name: string;
  address: string;
  phone: string;
  website: string;
  googlePlaceId: string;
}

export interface Review {
  id: string;
  gameId: string;
  rating: number;
  comment: string;
  customerName: string;
  createdAt: string;
  replied: boolean;
}

export interface Analytics {
  totalGames: number;
  activeGames: number;
  endedGames: number;
  totalScans: number;
  totalReviews: number;
  averageRating: number;
  replyRate: number;
  textReviewRate: number;
}