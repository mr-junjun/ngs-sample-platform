import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

// ========== 类型定义 ==========

export interface NgsSample {
  id: number;
  sample_id: string;
  patient_name: string;
  patient_id: string;
  gender: string;
  age: number;
  sample_type: string;
  cancer_type: string;
  cancer_subtype: string;
  panel_name: string;
  sequencing_date: string;
  laboratory: string;
  status: number;
  status_name: string;
  status_color: string;
  submitter_id: number;
  reviewer_id: number;
  signer_id: number;
  locked_by: number;
  locked_at: string;
  rejection_reason: string;
  created_at: string;
  updated_at: string;
  variant_summary?: {
    snv: number;
    cnv: number;
    fusion: number;
    total: number;
    annotated: number;
    need_evidence: number;
  };
  ngs_sample_variants?: NgsSampleVariant[];
}

export interface NgsSampleVariant {
  id: number;
  ngs_sample_id: number;
  variant_type: 'snv' | 'cnv' | 'fusion';
  variant_data: any;
  annotation_status: number;
  annotation_status_name: string;
  annotation_notes: string;
  civic_gene_id: number;
  civic_variant_id: number;
  civic_mp_id: number;
  gene: string;
  variant_name: string;
  ngs_variant_annotation?: NgsVariantAnnotation;
}

export interface NgsVariantAnnotation {
  id: number;
  ngs_sample_variant_id: number;
  civic_gene_id: number;
  civic_variant_id: number;
  civic_mp_id: number;
  civic_evidence_ids: number[];
  civic_assertion_ids: number[];
  tier: string;
  level: string;
  clinical_significance: string;
  direction: string;
  clinical_interpretation: string;
  treatment_recommendations: any[];
  evidence_sources: string;
}

export interface PaginatedResult<T> {
  samples?: T[];
  pagination?: {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
  };
}

export interface ImportResult {
  message: string;
  sample_id: string;
  variants_count: number;
}

export interface AnnotationResult {
  message: string;
  sample: NgsSample;
  annotation_result: {
    annotated: number;
    need_evidence: number;
    errors: any[];
  };
}

// ========== 服务类 ==========

@Injectable({
  providedIn: 'root'
})
export class NgsApiService {
  private readonly API_BASE = '/api/v1/ngs_samples';

  constructor(private http: HttpClient) {}

  // ========== 样本管理 ==========

  /**
   * 获取样本列表
   */
  getSamples(params?: {
    status?: number;
    cancer_type?: string;
    search?: string;
    page?: number;
    per_page?: number;
  }): Observable<PaginatedResult<NgsSample>> {
    let httpParams = new HttpParams();
    if (params) {
      Object.keys(params).forEach(key => {
        if (params[key as keyof typeof params] !== undefined) {
          httpParams = httpParams.set(key, params[key as keyof typeof params]!.toString());
        }
      });
    }
    return this.http.get<PaginatedResult<NgsSample>>(this.API_BASE, { params: httpParams });
  }

  /**
   * 获取单个样本详情
   */
  getSample(id: number): Observable<NgsSample> {
    return this.http.get<NgsSample>(`${this.API_BASE}/${id}`);
  }

  /**
   * 导入Excel文件
   */
  importExcel(file: File): Observable<ImportResult> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<ImportResult>(`${this.API_BASE}/import_excel`, formData);
  }

  /**
   * 注释样本
   */
  annotateSample(id: number): Observable<AnnotationResult> {
    return this.http.post<AnnotationResult>(`${this.API_BASE}/${id}/annotate`, {});
  }

  /**
   * 删除样本
   */
  deleteSample(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.API_BASE}/${id}`);
  }

  /**
   * 报告预览（返回HTML字符串）
   */
  previewReport(id: number): Observable<{ html: string }> {
    return this.http.get<{ html: string }>(`${this.API_BASE}/${id}/preview`);
  }

  /**
   * 报告预览（便捷方法，返回HTML字符串）
   */
  getPreview(id: number): Observable<string> {
    return this.http.get(`${this.API_BASE}/${id}/preview`, { responseType: 'text' });
  }

  // ========== 工作流操作 ==========

  /**
   * 开始一级分析
   */
  startLevel1(id: number, userId: number): Observable<{ message: string; sample: NgsSample }> {
    return this.http.post<{ message: string; sample: NgsSample }>(
      `${this.API_BASE}/${id}/start_level1`,
      { user_id: userId }
    );
  }

  /**
   * 完成一级分析
   */
  finishLevel1(id: number, userId: number): Observable<{ message: string; sample: NgsSample }> {
    return this.http.post<{ message: string; sample: NgsSample }>(
      `${this.API_BASE}/${id}/finish_level1`,
      { user_id: userId }
    );
  }

  /**
   * 开始二级分析
   */
  startLevel2(id: number, userId: number): Observable<{ message: string; sample: NgsSample }> {
    return this.http.post<{ message: string; sample: NgsSample }>(
      `${this.API_BASE}/${id}/start_level2`,
      { user_id: userId }
    );
  }

  /**
   * 驳回二级分析
   */
  rejectLevel2(id: number, userId: number, reason: string, backTo?: 'level1_processing' | 'pending_level1'): Observable<{ message: string; sample: NgsSample }> {
    return this.http.post<{ message: string; sample: NgsSample }>(
      `${this.API_BASE}/${id}/reject_level2`,
      { user_id: userId, reason, back_to: backTo }
    );
  }

  /**
   * 完成二级分析
   */
  finishLevel2(id: number, userId: number): Observable<{ message: string; sample: NgsSample }> {
    return this.http.post<{ message: string; sample: NgsSample }>(
      `${this.API_BASE}/${id}/finish_level2`,
      { user_id: userId }
    );
  }

  /**
   * 签发
   */
  signSample(id: number, userId: number): Observable<{ message: string; sample: NgsSample; report: any }> {
    return this.http.post<{ message: string; sample: NgsSample; report: any }>(
      `${this.API_BASE}/${id}/sign`,
      { user_id: userId }
    );
  }

  /**
   * 签发（便捷别名）
   */
  signReport(id: number, userId: number): Observable<{ message: string; sample: NgsSample; report: any }> {
    return this.signSample(id, userId);
  }

  // ========== 变异管理 ==========

  /**
   * 获取变异列表
   */
  getVariants(sampleId: number, params?: {
    type?: string;
    status?: number;
  }): Observable<{ variants: NgsSampleVariant[] }> {
    let httpParams = new HttpParams();
    if (params) {
      Object.keys(params).forEach(key => {
        if (params[key as keyof typeof params] !== undefined) {
          httpParams = httpParams.set(key, params[key as keyof typeof params]!.toString());
        }
      });
    }
    return this.http.get<{ variants: NgsSampleVariant[] }>(
      `${this.API_BASE}/${sampleId}/variants`,
      { params: httpParams }
    );
  }

  /**
   * 新增变异
   */
  createVariant(sampleId: number, variantType: string, variantData: any): Observable<{ message: string; variant: NgsSampleVariant }> {
    return this.http.post<{ message: string; variant: NgsSampleVariant }>(
      `${this.API_BASE}/${sampleId}/variants`,
      { variant_type: variantType, variant_data: variantData }
    );
  }

  /**
   * 更新变异
   */
  updateVariant(sampleId: number, variantId: number, variantData: any): Observable<{ message: string; variant: NgsSampleVariant }> {
    return this.http.patch<{ message: string; variant: NgsSampleVariant }>(
      `${this.API_BASE}/${sampleId}/variants/${variantId}`,
      { variant_data: variantData }
    );
  }

  /**
   * 删除变异
   */
  deleteVariant(sampleId: number, variantId: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(
      `${this.API_BASE}/${sampleId}/variants/${variantId}`
    );
  }

  /**
   * 重新注释变异
   */
  reannotateVariant(sampleId: number, variantId: number): Observable<{ message: string; variant: NgsSampleVariant }> {
    return this.http.post<{ message: string; variant: NgsSampleVariant }>(
      `${this.API_BASE}/${sampleId}/variants/${variantId}/reannotate`,
      {}
    );
  }
}