export type TChatRole = "user" | "assistant";

export interface IAiChatMessage {
  role: TChatRole;
  content: string;
}

export interface IAiAssistantRequest {
  message: string;
  location?: string;
  maxPrice?: number;
  history?: IAiChatMessage[];
}

export type TUrgencyLevel = "LOW" | "MEDIUM" | "HIGH" | "EMERGENCY";

export interface IRecommendedService {
  id: string;
  title: string;
  description: string;
  price: number;
  duration: number;
  category: {
    id: string;
    name: string;
  };
  technician: {
    id: string;
    name: string;
    location: string;
    rating: number;
    totalReviews: number;
    isAvailable: boolean;
  };
  reason: string;
}

export interface IAiAssistantResponse {
  diagnosis: string;
  urgency: TUrgencyLevel;
  safetyTips: string[];
  recommendedServices: IRecommendedService[];
  followUpQuestions: string[];
  noExactMatch: boolean;
}

export interface IGeminiServiceSelection {
  serviceId: string;
  reason: string;
}

export interface IGeminiStructuredOutput {
  diagnosis: string;
  urgency: TUrgencyLevel;
  safetyTips: string[];
  selectedServices: IGeminiServiceSelection[];
  followUpQuestions: string[];
}
