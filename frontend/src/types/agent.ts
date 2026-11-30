export interface DataCitation {
  source: string;
  data_type: 'Retrieved Data' | 'Calculated Value' | 'Model Prediction';
  metric: string;
  details: string;
}

export interface ClarificationPrompt {
  needs_clarification: boolean;
  clarification_question?: string | null;
  suggested_options: string[];
}

export interface AgentChatRequest {
  message: string;
  farm_id?: string;
  field_id?: string;
  language?: 'en' | 'ta';
  image_base64?: string;
  latitude?: number;
  longitude?: number;
  area_hectares?: number;
  crop_name?: string;
  session_id?: string;
}

export interface AgentChatResponse {
  session_id: string;
  reply: string;
  detected_intent: string;
  language?: string;
  tools_executed: string[];
  reasoning_steps: string[];
  data_citations: DataCitation[];
  clarification?: ClarificationPrompt | null;
  farm_context?: Record<string, any> | null;
}
