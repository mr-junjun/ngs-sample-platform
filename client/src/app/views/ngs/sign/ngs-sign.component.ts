import { Component, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NgsApiService, NgsSample, NgsSampleVariant } from '@app/core/services/ngs-api.service';
import { NgsAuthService } from '@app/core/services/ngs-auth.service';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

@Component({
  selector: 'app-ngs-sign',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="sign-container">
      @if (loading()) {
        <div class="loading-container">
          <div class="loading">加载中...</div>
        </div>
      } @else if (sample()) {
        <!-- 标题栏 -->
        <div class="header">
          <h1>报告签发</h1>
          <span 
            class="status-tag" 
            [style.background]="sample()!.status_color"
            [style.color]="getContrastColor(sample()!.status_color)">
            {{ sample()!.status_name }}
          </span>
        </div>

        <!-- 样本摘要 -->
        <div class="sample-summary">
          <div class="summary-item">
            <span class="label">样本编号</span>
            <span class="value">{{ sample()!.sample_id }}</span>
          </div>
          <div class="summary-item">
            <span class="label">患者姓名</span>
            <span class="value">{{ sample()!.patient_name }}</span>
          </div>
          <div class="summary-item">
            <span class="label">患者编号</span>
            <span class="value">{{ sample()!.patient_id }}</span>
          </div>
          <div class="summary-item">
            <span class="label">样本类型</span>
            <span class="value">{{ sample()!.sample_type }}</span>
          </div>
          <div class="summary-item">
            <span class="label">肿瘤类型</span>
            <span class="value">{{ sample()!.cancer_type }}</span>
          </div>
          <div class="summary-item">
            <span class="label">肿瘤亚型</span>
            <span class="value">{{ sample()!.cancer_subtype }}</span>
          </div>
          <div class="summary-item">
            <span class="label">检测Panel</span>
            <span class="value">{{ sample()!.panel_name }}</span>
          </div>
          <div class="summary-item">
            <span class="label">检测日期</span>
            <span class="value">{{ sample()!.sequencing_date | date:'yyyy-MM-dd' }}</span>
          </div>
        </div>

        <!-- 变异摘要 -->
        <div class="variant-summary">
          <h3>变异摘要</h3>
          <div class="variant-stats">
            <div class="stat-item">
              <span class="stat-value">{{ sample()!.variant_summary?.snv || 0 }}</span>
              <span class="stat-label">SNV/Indel</span>
            </div>
            <div class="stat-item">
              <span class="stat-value">{{ sample()!.variant_summary?.cnv || 0 }}</span>
              <span class="stat-label">CNV</span>
            </div>
            <div class="stat-item">
              <span class="stat-value">{{ sample()!.variant_summary?.fusion || 0 }}</span>
              <span class="stat-label">Fusion</span>
            </div>
            <div class="stat-item total">
              <span class="stat-value">{{ sample()!.variant_summary?.total || 0 }}</span>
              <span class="stat-label">总计</span>
            </div>
          </div>

          <!-- 变异列表 -->
          <div class="variant-list">
            @for (variant of getAnnotatedVariants(); track variant.id) {
              <div class="variant-row">
                <span class="variant-type" [class.snv]="variant.variant_type === 'snv'" [class.cnv]="variant.variant_type === 'cnv'" [class.fusion]="variant.variant_type === 'fusion'">
                  {{ variant.variant_type.toUpperCase() }}
                </span>
                <span class="variant-name">{{ getVariantName(variant) }}</span>
                @if (variant.variant_data?.civic_tier) {
                  <span class="tier-badge">{{ variant.variant_data?.civic_tier }}</span>
                }
                <span class="annotation-status success">已注释</span>
              </div>
            }
          </div>
        </div>

        <!-- 报告预览 -->
        <div class="report-preview">
          <h3>报告预览</h3>
          @if (reportUrl()) {
            <div class="preview-frame">
              <iframe [src]="reportUrl()" class="report-iframe"></iframe>
            </div>
          } @else {
            <div class="preview-loading">
              <div class="spinner"></div>
              <span>正在生成报告预览...</span>
            </div>
          }
        </div>

        <!-- 签发信息 -->
        <div class="sign-info">
          <h3>签发信息</h3>
          <div class="info-row">
            <span class="label">一级分析人</span>
            <span class="value">{{ getSubmitterName() }}</span>
          </div>
          <div class="info-row">
            <span class="label">二级审核人</span>
            <span class="value">{{ getReviewerName() }}</span>
          </div>
          <div class="info-row">
            <span class="label">签发人</span>
            <span class="value">{{ getCurrentUserName() }}</span>
          </div>
          <div class="info-row">
            <span class="label">签发时间</span>
            <span class="value">{{ getCurrentTime() }}</span>
          </div>
        </div>

        <!-- 操作按钮 -->
        <div class="action-buttons">
          <button class="btn-secondary" (click)="goBack()" [disabled]="submitting()">
            返回列表
          </button>
          <button class="btn-secondary" (click)="downloadReport()" [disabled]="!reportUrl() || submitting()">
            📥 下载报告
          </button>
          @if (canSign()) {
            <button class="btn-primary" (click)="signReport()" [disabled]="submitting()">
              @if (submitting()) {
                签发中...
              } @else {
                ✍️ 确认签发
              }
            </button>
          }
        </div>
      } @else {
        <div class="error-container">
          <div class="error">样本不存在或无权签发</div>
          <button class="btn-secondary" (click)="goBack()">返回列表</button>
        </div>
      }
    </div>
  `,
  styles: [`
    .sign-container {
      padding: 24px;
      max-width: 1200px;
      margin: 0 auto;
    }

    .loading-container, .error-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 400px;
    }

    .loading {
      font-size: 18px;
      color: #666;
    }

    .error {
      font-size: 18px;
      color: #f5222d;
      margin-bottom: 16px;
    }

    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
    }

    .header h1 {
      margin: 0;
      font-size: 24px;
    }

    .status-tag {
      padding: 6px 16px;
      border-radius: 4px;
      font-size: 14px;
      font-weight: 500;
    }

    .sample-summary {
      background: #fff;
      border-radius: 8px;
      padding: 24px;
      margin-bottom: 24px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;
    }

    .summary-item {
      display: flex;
      flex-direction: column;
    }

    .summary-item .label {
      font-size: 12px;
      color: #999;
      margin-bottom: 4px;
    }

    .summary-item .value {
      font-size: 14px;
      color: #333;
      font-weight: 500;
    }

    .variant-summary {
      background: #fff;
      border-radius: 8px;
      padding: 24px;
      margin-bottom: 24px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    }

    .variant-summary h3 {
      margin: 0 0 16px 0;
      font-size: 16px;
    }

    .variant-stats {
      display: flex;
      gap: 24px;
      margin-bottom: 24px;
    }

    .stat-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 16px 32px;
      background: #f5f5f5;
      border-radius: 8px;
    }

    .stat-item.total {
      background: #e6f7ff;
    }

    .stat-value {
      font-size: 32px;
      font-weight: 600;
      color: #1890ff;
    }

    .stat-label {
      font-size: 12px;
      color: #666;
    }

    .variant-list {
      max-height: 300px;
      overflow-y: auto;
    }

    .variant-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px 12px;
      border-bottom: 1px solid #f0f0f0;
    }

    .variant-row:last-child {
      border-bottom: none;
    }

    .variant-type {
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 500;
      background: #e6f7ff;
      color: #1890ff;
    }

    .variant-type.cnv {
      background: #f6ffed;
      color: #52c41a;
    }

    .variant-type.fusion {
      background: #fff7e6;
      color: #fa8c16;
    }

    .variant-name {
      flex: 1;
      font-size: 14px;
    }

    .tier-badge {
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 11px;
      background: #52c41a;
      color: #fff;
    }

    .annotation-status {
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 11px;
    }

    .annotation-status.success {
      background: #f6ffed;
      color: #52c41a;
    }

    .report-preview {
      background: #fff;
      border-radius: 8px;
      padding: 24px;
      margin-bottom: 24px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    }

    .report-preview h3 {
      margin: 0 0 16px 0;
      font-size: 16px;
    }

    .preview-frame {
      border: 1px solid #d9d9d9;
      border-radius: 4px;
      overflow: hidden;
    }

    .report-iframe {
      width: 100%;
      height: 600px;
      border: none;
    }

    .preview-loading {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 400px;
      background: #fafafa;
      border-radius: 4px;
    }

    .spinner {
      width: 40px;
      height: 40px;
      border: 3px solid #f0f0f0;
      border-top-color: #1890ff;
      border-radius: 50%;
      animation: spin 1s linear infinite;
      margin-bottom: 16px;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .sign-info {
      background: #fff;
      border-radius: 8px;
      padding: 24px;
      margin-bottom: 24px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    }

    .sign-info h3 {
      margin: 0 0 16px 0;
      font-size: 16px;
    }

    .info-row {
      display: flex;
      justify-content: space-between;
      padding: 8px 0;
      border-bottom: 1px solid #f0f0f0;
    }

    .info-row:last-child {
      border-bottom: none;
    }

    .info-row .label {
      color: #666;
      font-size: 14px;
    }

    .info-row .value {
      color: #333;
      font-size: 14px;
      font-weight: 500;
    }

    .action-buttons {
      display: flex;
      gap: 12px;
      justify-content: flex-end;
    }

    .btn-primary, .btn-secondary {
      padding: 10px 32px;
      border-radius: 4px;
      font-size: 14px;
      cursor: pointer;
      border: none;
      transition: all 0.3s;
    }

    .btn-primary {
      background: #1890ff;
      color: #fff;
    }

    .btn-primary:hover:not(:disabled) {
      background: #40a9ff;
    }

    .btn-secondary {
      background: #fff;
      color: #333;
      border: 1px solid #d9d9d9;
    }

    .btn-secondary:hover:not(:disabled) {
      border-color: #1890ff;
      color: #1890ff;
    }

    button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  `]
})
export class NgsSignComponent implements OnInit {
  sample = signal<NgsSample | null>(null);
  reportUrl = signal<SafeResourceUrl | null>(null);
  loading = signal(true);
  submitting = signal(false);

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private api: NgsApiService,
    private auth: NgsAuthService,
    private message: NzMessageService,
    private sanitizer: DomSanitizer
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadSample(Number(id));
    }
  }

  loadSample(id: number): void {
    this.loading.set(true);
    this.api.getSample(id).subscribe({
      next: (data) => {
        this.sample.set(data);
        this.loading.set(false);
        this.loadReportPreview(id);
      },
      error: (error) => {
        this.message.error('加载失败: ' + (error.error?.error || '网络错误'));
        this.loading.set(false);
      }
    });
  }

  loadReportPreview(id: number): void {
    this.api.getPreview(id).subscribe({
      next: (html) => {
        // 创建Blob URL用于预览
        const blob = new Blob([html], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        this.reportUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(url));
      },
      error: (error) => {
        this.message.error('预览加载失败: ' + (error.error?.error || '网络错误'));
      }
    });
  }

  getAnnotatedVariants(): NgsSampleVariant[] {
    return this.sample()?.ngs_sample_variants?.filter(v => v.annotation_status >= 1) || [];
  }

  getVariantName(variant: NgsSampleVariant): string {
    if (variant.variant_type === 'snv') {
      return `${variant.variant_data?.gene} ${variant.variant_data?.protein_change || ''}`;
    } else if (variant.variant_type === 'cnv') {
      return `${variant.variant_data?.gene} ${variant.variant_data?.cnv_type === 'amp' ? '扩增' : '缺失'}`;
    } else if (variant.variant_type === 'fusion') {
      return `${variant.variant_data?.gene_a}-${variant.variant_data?.gene_b}`;
    }
    return '未知变异';
  }

  getSubmitterName(): string {
    return `用户${this.sample()?.submitter_id || ''}`;
  }

  getReviewerName(): string {
    return `用户${this.sample()?.reviewer_id || ''}`;
  }

  getCurrentUserName(): string {
    return this.auth.currentUser()?.name || '当前用户';
  }

  getCurrentTime(): string {
    return new Date().toLocaleString('zh-CN');
  }

  canSign(): boolean {
    const sample = this.sample();
    const user = this.auth.currentUser();
    if (!sample || !user) return false;
    // 状态为待签发(4)且有签发权限
    return sample.status === 4 && this.auth.canSign();
  }

  downloadReport(): void {
    const sampleId = this.sample()?.sample_id;
    if (!sampleId) return;

    // 触发下载
    const link = document.createElement('a');
    link.href = `/api/v1/ngs_samples/${this.sample()?.id}/preview`;
    link.download = `${sampleId}_report.html`;
    link.click();
  }

  signReport(): void {
    if (!confirm('确认签发报告吗？签发后报告将归档并不可修改。')) return;

    const sampleId = this.sample()!.id;
    const userId = this.auth.currentUser()?.id || 1;

    this.submitting.set(true);
    this.api.signReport(sampleId, userId).subscribe({
      next: () => {
        this.message.success('报告已签发成功');
        this.router.navigate(['/ngs/samples']);
      },
      error: (error) => {
        this.message.error('签发失败: ' + (error.error?.error || '网络错误'));
        this.submitting.set(false);
      }
    });
  }

  goBack(): void {
    this.router.navigate(['/ngs/samples']);
  }

  getContrastColor(hexColor: string): string {
    if (!hexColor) return '#fff';
    const r = parseInt(hexColor.slice(1, 3), 16);
    const g = parseInt(hexColor.slice(3, 5), 16);
    const b = parseInt(hexColor.slice(5, 7), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.5 ? '#000' : '#fff';
  }
}
