import { Component, OnInit, signal, computed } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NgsApiService, NgsSample, NgsSampleVariant } from '@app/core/services/ngs-api.service';
import { NgsAuthService } from '@app/core/services/ngs-auth.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-ngs-level2',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="level2-container">
      @if (loading()) {
        <div class="loading-container">
          <div class="loading">加载中...</div>
        </div>
      } @else if (sample()) {
        <!-- 样本信息卡片 -->
        <div class="sample-info-card">
          <div class="card-header">
            <h2>二级分析审核</h2>
            <span 
              class="status-tag" 
              [style.background]="sample()!.status_color"
              [style.color]="getContrastColor(sample()!.status_color)">
              {{ sample()!.status_name }}
            </span>
          </div>
          <div class="info-grid">
            <div class="info-item">
              <span class="label">样本编号</span>
              <span class="value">{{ sample()!.sample_id }}</span>
            </div>
            <div class="info-item">
              <span class="label">患者姓名</span>
              <span class="value">{{ sample()!.patient_name }}</span>
            </div>
            <div class="info-item">
              <span class="label">样本类型</span>
              <span class="value">{{ sample()!.sample_type }}</span>
            </div>
            <div class="info-item">
              <span class="label">肿瘤类型</span>
              <span class="value">{{ sample()!.cancer_type }} - {{ sample()!.cancer_subtype }}</span>
            </div>
            <div class="info-item">
              <span class="label">检测Panel</span>
              <span class="value">{{ sample()!.panel_name }}</span>
            </div>
            <div class="info-item">
              <span class="label">一级分析人</span>
              <span class="value">{{ getSubmitterName() }}</span>
            </div>
          </div>
        </div>

        <!-- 变异列表 -->
        <div class="variants-section">
          <h3>变异列表 ({{ variants().length }}个)</h3>
          
          @for (variant of variants(); track variant.id) {
            <div class="variant-card" [class.needs-evidence]="needsEvidence(variant)">
              <div class="variant-header">
                <span class="variant-type-badge" [class.snv]="variant.variant_type === 'snv'" [class.cnv]="variant.variant_type === 'cnv'" [class.fusion]="variant.variant_type === 'fusion'">
                  {{ variant.variant_type.toUpperCase() }}
                </span>
                <span class="variant-name">{{ getVariantName(variant) }}</span>
                <span 
                  class="annotation-status" 
                  [style.background]="getAnnotationStatusColor(variant.annotation_status)">
                  {{ variant.annotation_status_name }}
                </span>
              </div>
              
              <div class="variant-details">
                @if (variant.variant_type === 'snv') {
                  <div class="detail-row">
                    <span class="label">基因:</span>
                    <span class="value">{{ variant.variant_data?.gene }}</span>
                  </div>
                  <div class="detail-row">
                    <span class="label">变异:</span>
                    <span class="value">{{ variant.variant_data?.transcript_change }}</span>
                  </div>
                  <div class="detail-row">
                    <span class="label">频率:</span>
                    <span class="value">{{ variant.variant_data?.allele_frequency | number:'1.2-2' }}%</span>
                  </div>
                  <div class="detail-row">
                    <span class="label">深度:</span>
                    <span class="value">{{ variant.variant_data?.depth }}</span>
                  </div>
                }
                
                @if (variant.variant_type === 'cnv') {
                  <div class="detail-row">
                    <span class="label">基因:</span>
                    <span class="value">{{ variant.variant_data?.gene }}</span>
                  </div>
                  <div class="detail-row">
                    <span class="label">拷贝数:</span>
                    <span class="value">{{ variant.variant_data?.copy_number }}</span>
                  </div>
                  <div class="detail-row">
                    <span class="label">类型:</span>
                    <span class="value">{{ variant.variant_data?.cnv_type === 'amp' ? '扩增' : '缺失' }}</span>
                  </div>
                }
                
                @if (variant.variant_type === 'fusion') {
                  <div class="detail-row">
                    <span class="label">融合基因:</span>
                    <span class="value">{{ variant.variant_data?.gene_a }} - {{ variant.variant_data?.gene_b }}</span>
                  </div>
                  <div class="detail-row">
                    <span class="label">断点:</span>
                    <span class="value">{{ variant.variant_data?.breakpoint }}</span>
                  </div>
                }
              </div>

              <!-- 注释信息 -->
              @if (variant.civic_gene_id) {
                <div class="annotation-info">
                  <div class="annotation-header">
                    <span class="label">CIViC注释:</span>
                    <a [href]="'https://civicdb.org/genes/' + variant.civic_gene_id" target="_blank" class="civic-link">
                      查看详情 ↗
                    </a>
                  </div>
                  @if (variant.variant_data?.civic_evidence_count) {
                    <span class="evidence-count">{{ variant.variant_data?.civic_evidence_count }} 条证据</span>
                  }
                  @if (variant.variant_data?.civic_tier) {
                    <span class="tier-badge">{{ variant.variant_data?.civic_tier }}</span>
                  }
                </div>
              }

              <!-- 需要补充证据提示 -->
              @if (needsEvidence(variant)) {
                <div class="evidence-warning">
                  ⚠️ 该变异需要补充临床证据
                </div>
              }

              <!-- 审核批注 -->
              <div class="review-notes">
                <label>审核批注:</label>
                <textarea 
                  [(ngModel)]="variant.annotation_notes" 
                  placeholder="输入审核意见或修改建议..."
                  rows="2"
                  class="notes-input"></textarea>
              </div>
            </div>
          }
        </div>

        <!-- 操作按钮 -->
        <div class="action-buttons">
          <button class="btn-secondary" (click)="goBack()" [disabled]="submitting()">
            返回列表
          </button>
          
          @if (canReject()) {
            <button class="btn-danger" (click)="showRejectModal()" [disabled]="submitting()">
              ❌ 驳回重做
            </button>
          }
          
          @if (canApprove()) {
            <button class="btn-success" (click)="submitApproval()" [disabled]="submitting()">
              @if (submitting()) {
                处理中...
              } @else {
                ✓ 通过审核
              }
            </button>
          }
          
          @if (canSign()) {
            <button class="btn-primary" (click)="signReport()" [disabled]="submitting()">
              @if (submitting()) {
                签发中...
              } @else {
                📋 直接签发
              }
            </button>
          }
        </div>

        <!-- 驳回弹窗 -->
        @if (showReject()) {
          <div class="modal-overlay" (click)="closeRejectModal()">
            <div class="modal-content" (click)="$event.stopPropagation()">
              <h3>驳回原因</h3>
              <textarea 
                [(ngModel)]="rejectReason" 
                placeholder="请输入驳回原因，将反馈给一级分析人..."
                rows="4"
                class="reject-input"></textarea>
              <div class="modal-buttons">
                <button class="btn-secondary" (click)="closeRejectModal()">取消</button>
                <button class="btn-danger" (click)="confirmReject()" [disabled]="!rejectReason.trim() || submitting()">
                  确认驳回
                </button>
              </div>
            </div>
          </div>
        }
      } @else {
        <div class="error-container">
          <div class="error">样本不存在或无权访问</div>
          <button class="btn-secondary" (click)="goBack()">返回列表</button>
        </div>
      }
    </div>
  `,
  styles: [`
    .level2-container {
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

    .sample-info-card {
      background: #fff;
      border-radius: 8px;
      padding: 24px;
      margin-bottom: 24px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    }

    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
    }

    .card-header h2 {
      margin: 0;
      font-size: 20px;
    }

    .status-tag {
      padding: 4px 12px;
      border-radius: 4px;
      font-size: 14px;
      font-weight: 500;
    }

    .info-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 16px;
    }

    .info-item {
      display: flex;
      flex-direction: column;
    }

    .info-item .label {
      font-size: 12px;
      color: #999;
      margin-bottom: 4px;
    }

    .info-item .value {
      font-size: 14px;
      color: #333;
    }

    .variants-section {
      background: #fff;
      border-radius: 8px;
      padding: 24px;
      margin-bottom: 24px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    }

    .variants-section h3 {
      margin: 0 0 16px 0;
      font-size: 16px;
    }

    .variant-card {
      border: 1px solid #e8e8e8;
      border-radius: 8px;
      padding: 16px;
      margin-bottom: 16px;
      transition: all 0.3s;
    }

    .variant-card.needs-evidence {
      border-color: #faad14;
      background: #fffbe6;
    }

    .variant-header {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 12px;
    }

    .variant-type-badge {
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 500;
      background: #e6f7ff;
      color: #1890ff;
    }

    .variant-type-badge.cnv {
      background: #f6ffed;
      color: #52c41a;
    }

    .variant-type-badge.fusion {
      background: #fff7e6;
      color: #fa8c16;
    }

    .variant-name {
      font-size: 16px;
      font-weight: 500;
    }

    .annotation-status {
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 12px;
      margin-left: auto;
    }

    .variant-details {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin-bottom: 12px;
    }

    .detail-row {
      display: flex;
      gap: 8px;
    }

    .detail-row .label {
      color: #999;
      font-size: 13px;
    }

    .detail-row .value {
      color: #333;
      font-size: 13px;
    }

    .annotation-info {
      background: #f0f5ff;
      padding: 12px;
      border-radius: 4px;
      margin-bottom: 12px;
    }

    .annotation-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    }

    .civic-link {
      color: #1890ff;
      text-decoration: none;
    }

    .civic-link:hover {
      text-decoration: underline;
    }

    .evidence-count {
      font-size: 12px;
      color: #666;
      margin-right: 12px;
    }

    .tier-badge {
      background: #52c41a;
      color: #fff;
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 12px;
    }

    .evidence-warning {
      background: #fff7e6;
      border: 1px solid #ffc53d;
      color: #d48806;
      padding: 8px 12px;
      border-radius: 4px;
      margin-bottom: 12px;
      font-size: 13px;
    }

    .review-notes {
      margin-top: 12px;
    }

    .review-notes label {
      display: block;
      font-size: 13px;
      color: #666;
      margin-bottom: 4px;
    }

    .notes-input {
      width: 100%;
      padding: 8px 12px;
      border: 1px solid #d9d9d9;
      border-radius: 4px;
      font-size: 13px;
      resize: vertical;
    }

    .notes-input:focus {
      outline: none;
      border-color: #1890ff;
    }

    .action-buttons {
      display: flex;
      gap: 12px;
      justify-content: flex-end;
    }

    .btn-primary, .btn-secondary, .btn-success, .btn-danger {
      padding: 8px 24px;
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

    .btn-success {
      background: #52c41a;
      color: #fff;
    }

    .btn-success:hover:not(:disabled) {
      background: #73d13d;
    }

    .btn-danger {
      background: #ff4d4f;
      color: #fff;
    }

    .btn-danger:hover:not(:disabled) {
      background: #ff7875;
    }

    button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .modal-overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0,0,0,0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
    }

    .modal-content {
      background: #fff;
      border-radius: 8px;
      padding: 24px;
      width: 500px;
      max-width: 90%;
    }

    .modal-content h3 {
      margin: 0 0 16px 0;
    }

    .reject-input {
      width: 100%;
      padding: 8px 12px;
      border: 1px solid #d9d9d9;
      border-radius: 4px;
      font-size: 14px;
      resize: vertical;
      margin-bottom: 16px;
    }

    .modal-buttons {
      display: flex;
      gap: 12px;
      justify-content: flex-end;
    }
  `]
})
export class NgsLevel2Component implements OnInit {
  sample = signal<NgsSample | null>(null);
  variants = signal<NgsSampleVariant[]>([]);
  loading = signal(true);
  submitting = signal(false);
  showReject = signal(false);
  rejectReason = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private api: NgsApiService,
    private auth: NgsAuthService,
    private message: NzMessageService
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
        this.variants.set(data.ngs_sample_variants || []);
        this.loading.set(false);
      },
      error: (error) => {
        this.message.error('加载失败: ' + (error.error?.error || '网络错误'));
        this.loading.set(false);
      }
    });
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

  needsEvidence(variant: NgsSampleVariant): boolean {
    return variant.annotation_status === 0 || variant.annotation_status === 3;
  }

  getAnnotationStatusColor(status: number): string {
    const colors: { [key: number]: string } = {
      0: '#faad14', // 待注释
      1: '#52c41a', // 已注释
      2: '#1890ff', // 审核中
      3: '#ff4d4f', // 需补充
      4: '#722ed1'  // 已完成
    };
    return colors[status] || '#d9d9d9';
  }

  getSubmitterName(): string {
    // 简化处理，实际应从用户服务获取
    return `用户${this.sample()?.submitter_id || ''}`;
  }

  // 权限判断
  canReject(): boolean {
    const sample = this.sample();
    if (!sample) return false;
    // 状态为待二级分析(3)时可驳回
    return sample.status === 3;
  }

  canApprove(): boolean {
    const sample = this.sample();
    if (!sample) return false;
    // 状态为待二级分析(3)时可审核通过
    return sample.status === 3;
  }

  canSign(): boolean {
    const sample = this.sample();
    const user = this.auth.currentUser();
    if (!sample || !user) return false;
    // 审核人可以直接签发（状态为待二级分析且用户有签发权限）
    return sample.status === 3 && this.auth.canSign();
  }

  showRejectModal(): void {
    this.rejectReason = '';
    this.showReject.set(true);
  }

  closeRejectModal(): void {
    this.showReject.set(false);
    this.rejectReason = '';
  }

  confirmReject(): void {
    if (!this.rejectReason.trim()) {
      this.message.warning('请输入驳回原因');
      return;
    }

    const sampleId = this.sample()!.id;
    const userId = this.auth.currentUser()?.id || 1;

    this.submitting.set(true);
    this.api.rejectLevel2(sampleId, userId, this.rejectReason).subscribe({
      next: () => {
        this.message.success('已驳回，样本已返回一级分析');
        this.closeRejectModal();
        this.router.navigate(['/ngs/samples']);
      },
      error: (error) => {
        this.message.error('驳回失败: ' + (error.error?.error || '网络错误'));
        this.submitting.set(false);
      }
    });
  }

  submitApproval(): void {
    if (!confirm('确认通过二级分析审核吗？')) return;

    const sampleId = this.sample()!.id;
    const userId = this.auth.currentUser()?.id || 1;

    this.submitting.set(true);
    this.api.finishLevel2(sampleId, userId).subscribe({
      next: () => {
        this.message.success('审核通过，样本已进入待签发状态');
        this.router.navigate(['/ngs/samples']);
      },
      error: (error) => {
        this.message.error('审核失败: ' + (error.error?.error || '网络错误'));
        this.submitting.set(false);
      }
    });
  }

  signReport(): void {
    if (!confirm('确认直接签发报告吗？签发后将生成最终报告。')) return;

    const sampleId = this.sample()!.id;
    const userId = this.auth.currentUser()?.id || 1;

    this.submitting.set(true);
    this.api.signReport(sampleId, userId).subscribe({
      next: () => {
        this.message.success('报告已签发');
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
