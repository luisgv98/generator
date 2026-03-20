export interface AiSession {
  id: number;
  source: string;
  model_name: string | null;
  initial_prompt: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface AiSessionStep {
  id: number;
  session_id: number;
  step_index: number;
  role: string;
  message: string;
  created_at: string;
}

export interface AiStoredSpec {
  id: number;
  session_id: number;
  kind: 'proposed' | 'final' | string;
  spec_json: any;
  created_at: string;
}

export interface AiStoredDiff {
  id: number;
  session_id: number;
  diff_json: any;
  created_at: string;
}

export interface AiSessionListResponse {
  items: AiSession[];
  total: number;
}

export interface AiSessionDetailResponse {
  session: AiSession;
  steps: AiSessionStep[];
  specs: AiStoredSpec[];
  diffs: AiStoredDiff[];
}

export interface ApprovedExample {
  id: number;
  name: string;
  description: string;
  tags_json: string[];
  pattern: string | null;
  entity_name: string | null;
  spec_json: any;
  created_at: string;
}

export interface ApprovedExampleListResponse {
  items: ApprovedExample[];
  total: number;
}