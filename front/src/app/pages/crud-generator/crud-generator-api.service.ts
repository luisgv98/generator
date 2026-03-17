import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CrudGeneratorSpec } from './crud-generator.types';

@Injectable({ providedIn: 'root' })
export class CrudGeneratorApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = 'http://localhost:3001/api';

  generate(spec: CrudGeneratorSpec) {
    return this.http.post(`${this.baseUrl}/generator/crud`, spec, {
      responseType: 'blob'
    });
  }
}
