import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AiSessionDetailResponse,
  AiSessionListResponse,
  ApprovedExample,
  ApprovedExampleListResponse,
} from './learning-admin.types';

@Injectable({ providedIn: 'root' })
export class LearningAdminService {
  private readonly http = inject(HttpClient);
  private readonly sessionsBaseUrl = 'http://localhost:3001/api/ai-sessions';
  private readonly examplesBaseUrl = 'http://localhost:3001/api/approved-examples';

  listSessions(): Observable<AiSessionListResponse> {
    return this.http.get<AiSessionListResponse>(this.sessionsBaseUrl);
  }

  getSessionDetail(sessionId: number): Observable<AiSessionDetailResponse> {
    return this.http.get<AiSessionDetailResponse>(`${this.sessionsBaseUrl}/${sessionId}`);
  }

  deleteSession(sessionId: number): Observable<{ ok: boolean; deletedSessionId: number }> {
    return this.http.delete<{ ok: boolean; deletedSessionId: number }>(
      `${this.sessionsBaseUrl}/${sessionId}`
    );
  }

  deleteAllSessions(): Observable<{ ok: boolean; message: string }> {
    return this.http.delete<{ ok: boolean; message: string }>(this.sessionsBaseUrl);
  }

  listApprovedExamples(): Observable<ApprovedExampleListResponse> {
    return this.http.get<ApprovedExampleListResponse>(this.examplesBaseUrl);
  }

  createApprovedExampleFromSession(payload: {
    sessionId: number;
    kind: 'proposed' | 'final';
    name: string;
    description: string;
    tags: string[];
  }): Observable<{ sessionId: number; kind: string; example: ApprovedExample }> {
    return this.http.post<{ sessionId: number; kind: string; example: ApprovedExample }>(
      `${this.examplesBaseUrl}/from-session`,
      payload
    );
  }

  deleteApprovedExample(exampleId: number): Observable<{ ok: boolean; deletedExampleId: number }> {
    return this.http.delete<{ ok: boolean; deletedExampleId: number }>(
      `${this.examplesBaseUrl}/${exampleId}`
    );
  }
}