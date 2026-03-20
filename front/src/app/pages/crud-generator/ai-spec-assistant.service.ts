import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AiWizardResponse, AiWizardState } from './ai-spec-assistant.types';

@Injectable({ providedIn: 'root' })
export class AiSpecAssistantService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = 'http://localhost:3001/api/ai-wizard';

  startWizard(description: string): Observable<AiWizardResponse> {
    return this.http.post<AiWizardResponse>(`${this.baseUrl}/start`, {
      description,
    });
  }

  answerWizard(
    sessionId: number,
    state: AiWizardState,
    answer: string
  ): Observable<AiWizardResponse> {
    return this.http.post<AiWizardResponse>(`${this.baseUrl}/answer`, {
      sessionId,
      state,
      answer,
    });
  }
}