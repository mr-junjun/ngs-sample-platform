import { Component, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NgsApiService, NgsSample, NgsSampleVariant } from '@app/core/services/ngs-api.service';
import { NgsAuthService } from '@app/core/services/ngs-auth.service';

@Component({
  selector: 'app-ngs-level1',
  standalone: true,
  imports: [],
  template: `
    <div class="level1-container">
      @if (loading()) {
        <div class="loading-container">
          <div class="loading">加载中...</div>
        </div>
      } @else if (sample()) {
        <!-- 样本信息卡片 -->
        <div class="sample-info-card">
          <div class="card-header">
            <h2>样本信息</h2>
            <span 
              class="status-tag" 
              [style.background]="sample()!.status_color"
              [style.color]="getContrastColor(sample()!.status_color)">
              {{ sample()!.status_name }}
            </span>
          </div>
          <div class="info-grid">
            <div class="info-item">
              <label>样本ID</label>
              <span>{{ sample()!.sample_id }}</span>
            </div>
            <div class="info-item">
              <label>患者姓名</label>
              <span>{{ sample()!.patient_name }}</span>
            </div>
            <div class="info-item">
              <label>患者ID</label>
              <span>{{ sample()!.patient_id }}</span>
            </div>
            <div class="info-item">
              <label>性别/年龄</label>
              <span>{{ sample()!.gender }} / {{ sample()!.age }}岁</span>
            </div>
            <div class="info-item">
              <label>样本类型</label>
              <span>{{ sample()!.sample_type }}</span>
            </div>
            <div class="info-item">
              <label>癌症类型</label>
              <span>{{ sample()!.cancer_type }} {{ sample()!.cancer_subtype ? '/ ' + sample()!.cancer_subtype : '' }}</span>
            </div>
            <div class="info-item">
              <label>检测Panel</label>
              <span>{{ sample()!.panel_name }}</span>
            </div>
            <div class="info-item">
              <label>检测日期</label>
              <span>{{ sample()!.sequencing_date }}</span>
            </div>
          </div>
        </div>

        <!-- 变异列表卡片 -->
        <div class="variants-card">
          <div class="card-header">
            <h2>变异列表 ({{ variants().length }})</h2>
            <div class="header-actions">
              <button class="btn-primary" (click)="showAddVariantModal()">
                ➕ 新增变异
              </button>
              <button class="btn-success" (click)="submitAnalysis()" [disabled]="submitting()">
                @if (submitting()) {
                  提交中...
                } @else {
                  ✅ 提交分析
                }
              </button>
              <button class="btn-default" (click)="goBack()">返回列表</button>
            </div>
          </div>

          <!-- 变异类型Tab -->
          <div class="variant-tabs">
            <button 
              [class.active]="activeTab() === 'all'" 
              (click)="activeTab.set('all')">
              全部 ({{ variants().length }})
            </button>
            <button 
              [class.active]="activeTab() === 'snv'" 
              (click)="activeTab.set('snv')">
              SNV ({{ getVariantsByType('snv').length }})
            </button>
            <button 
              [class.active]="activeTab() === 'cnv'" 
              (click)="activeTab.set('cnv')">
              CNV ({{ getVariantsByType('cnv').length }})
            </button>
            <button 
              [class.active]="activeTab() === 'fusion'" 
              (click)="activeTab.set('fusion')">
              Fusion ({{ getVariantsByType('fusion').length }})
            </button>
          </div>

          <!-- 变异表格 -->
          <table class="variants-table">
            <thead>
              <tr>
                <th>基因</th>
                <th>变异</th>
                <th>类型</th>
                <th>注释状态</th>
                <th>Tier/Level</th>
                <th>临床意义</th>
                <th>证据数</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              @for (variant of getFilteredVariants(); track variant.id) {
                <tr>
                  <td><strong>{{ variant.gene }}</strong></td>
                  <td>{{ variant.variant_name }}</td>
                  <td>
                    <span [class]="'type-tag type-' + variant.variant_type">
                      {{ variant.variant_type.toUpperCase() }}
                    </span>
                  </td>
                  <td>
                    <span [class]="'status-tag status-' + variant.annotation_status">
                      {{ variant.annotation_status_name }}
                    </span>
                  </td>
                  <td>
                    @if (variant.ngs_variant_annotation) {
                      {{ variant.ngs_variant_annotation.tier }}
                      @if (variant.ngs_variant_annotation.level) {
                        / {{ variant.ngs_variant_annotation.level }}
                      }
                    } @else {
                      -
                    }
                  </td>
                  <td>
                    @if (variant.ngs_variant_annotation?.clinical_significance) {
                      <span class="significance">{{ variant.ngs_variant_annotation!.clinical_significance }}</span>
                    } @else if (variant.annotation_notes) {
                      <span class="notes" [title]="variant.annotation_notes">{{ variant.annotation_notes | slice:0:20 }}...</span>
                    } @else {
                      -
                    }
                  </td>
                  <td>
                    @if (variant.ngs_variant_annotation) {
                      {{ variant.ngs_variant_annotation.civic_evidence_ids?.length || 0 }}
                    } @else {
                      0
                    }
                  </td>
                  <td class="actions">
                    <button class="btn-link" (click)="editVariant(variant)">编辑</button>
                    <button class="btn-link" (click)="reannotateVariant(variant)">重新注释</button>
                    <button class="btn-danger-link" (click)="deleteVariant(variant)">删除</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>

          @if (getFilteredVariants().length === 0) {
            <div class="empty">暂无变异数据</div>
          }
        </div>
      }

      <!-- 编辑变异模态框 -->
      @if (editModalVisible()) {
        <div class="modal-overlay" (click)="closeEditModal()">
          <div class="modal-content" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>{{ editingVariant() ? '编辑变异' : '新增变异' }}</h3>
              <button class="close-btn" (click)="closeEditModal()">×</button>
            </div>
            <div class="modal-body">
              <!-- 变异类型选择（仅新增时显示） -->
              @if (!editingVariant()) {
                <div class="form-group">
                  <label>变异类型 <span class="required">*</span></label>
                  <select [(ngModel)]="editForm.variant_type">
                    <option value="snv">SNV/Indel</option>
                    <option value="cnv">CNV</option>
                    <option value="fusion">Fusion</option>
                  </select>
                </div>
              }

              <!-- SNV表单 -->
              @if (editForm.variant_type === 'snv') {
                <div class="form-row">
                  <div class="form-group">
                    <label>基因 <span class="required">*</span></label>
                    <input type="text" [(ngModel)]="editForm.data.gene" placeholder="如: EGFR">
                  </div>
                  <div class="form-group">
                    <label>转录本</label>
                    <input type="text" [(ngModel)]="editForm.data.transcript" placeholder="如: NM_005228.5">
                  </div>
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label>HGVS_c</label>
                    <input type="text" [(ngModel)]="editForm.data.hgvs_c" placeholder="如: c.2573T>G">
                  </div>
                  <div class="form-group">
                    <label>HGVS_p <span class="required">*</span></label>
                    <input type="text" [(ngModel)]="editForm.data.hgvs_p" placeholder="如: p.Leu858Arg">
                  </div>
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label>染色体</label>
                    <input type="text" [(ngModel)]="editForm.data.chr" placeholder="如: 7">
                  </div>
                  <div class="form-group">
                    <label>位置</label>
                    <input type="number" [(ngModel)]="editForm.data.pos" placeholder="如: 55259515">
                  </div>
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label>Ref</label>
                    <input type="text" [(ngModel)]="editForm.data.ref" placeholder="如: T">
                  </div>
                  <div class="form-group">
                    <label>Alt</label>
                    <input type="text" [(ngModel)]="editForm.data.alt" placeholder="如: G">
                  </div>
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label>VAF (%)</label>
                    <input type="number" [(ngModel)]="editForm.data.vaf" step="0.1" placeholder="如: 35.2">
                  </div>
                  <div class="form-group">
                    <label>Depth</label>
                    <input type="number" [(ngModel)]="editForm.data.depth" placeholder="如: 1250">
                  </div>
                </div>
              }

              <!-- CNV表单 -->
              @if (editForm.variant_type === 'cnv') {
                <div class="form-row">
                  <div class="form-group">
                    <label>基因 <span class="required">*</span></label>
                    <input type="text" [(ngModel)]="editForm.data.gene" placeholder="如: EGFR">
                  </div>
                  <div class="form-group">
                    <label>CNV类型 <span class="required">*</span></label>
                    <select [(ngModel)]="editForm.data.cnv_type">
                      <option value="Amplification">扩增</option>
                      <option value="Deletion">缺失</option>
                    </select>
                  </div>
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label>拷贝数</label>
                    <input type="number" [(ngModel)]="editForm.data.copy_number" placeholder="如: 8">
                  </div>
                  <div class="form-group">
                    <label>染色体区带</label>
                    <input type="text" [(ngModel)]="editForm.data.cytoband" placeholder="如: 7p11.2">
                  </div>
                </div>
              }

              <!-- Fusion表单 -->
              @if (editForm.variant_type === 'fusion') {
                <div class="form-row">
                  <div class="form-group">
                    <label>5'基因 <span class="required">*</span></label>
                    <input type="text" [(ngModel)]="editForm.data.gene_5prime" placeholder="如: EML4">
                  </div>
                  <div class="form-group">
                    <label>3'基因 <span class="required">*</span></label>
                    <input type="text" [(ngModel)]="editForm.data.gene_3prime" placeholder="如: ALK">
                  </div>
                </div>
                <div class="form-row">
                  <div class="form-group full-width">
                    <label>融合名称</label>
                    <input type="text" [(ngModel)]="editForm.data.fusion_name" placeholder="如: EML4-ALK">
                  </div>
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label>支持reads数</label>
                    <input type="number" [(ngModel)]="editForm.data.supporting_reads" placeholder="如: 156">
                  </div>
                </div>
              }
            </div>
            <div class="modal-footer">
              <button class="btn-default" (click)="closeEditModal()">取消</button>
              <button class="btn-primary" (click)="saveVariant()" [disabled]="savingVariant()">
                @if (savingVariant()) {
                  保存中...
                } @else {
                  保存
                }
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .level1-container {
      padding: 24px;
      background: #f5f5f5;
      min-height: calc(100vh - 64px);
    }
    
    .loading-container {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 400px;
    }
    
    .loading {
      color: #999;
      font-size: 16px;
    }
    
    .sample-info-card,
    .variants-card {
      background: #fff;
      border-radius: 8px;
      padding: 24px;
      margin-bottom: 16px;
    }
    
    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
    }
    
    .card-header h2 {
      margin: 0;
      font-size: 18px;
      color: #333;
    }
    
    .header-actions {
      display: flex;
      gap: 12px;
    }
    
    .info-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;
    }
    
    .info-item {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    
    .info-item label {
      font-size: 12px;
      color: #999;
    }
    
    .info-item span {
      font-size: 14px;
      color: #333;
    }
    
    .status-tag {
      padding: 4px 12px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 500;
    }
    
    .variant-tabs {
      display: flex;
      gap: 8px;
      margin-bottom: 16px;
      border-bottom: 1px solid #f0f0f0;
      padding-bottom: 12px;
    }
    
    .variant-tabs button {
      padding: 8px 16px;
      border: 1px solid #d9d9d9;
      background: #fff;
      border-radius: 4px;
      cursor: pointer;
      font-size: 14px;
    }
    
    .variant-tabs button.active {
      background: #1890ff;
      color: #fff;
      border-color: #1890ff;
    }
    
    .variants-table {
      width: 100%;
      border-collapse: collapse;
    }
    
    .variants-table th,
    .variants-table td {
      padding: 12px;
      text-align: left;
      border-bottom: 1px solid #f0f0f0;
    }
    
    .variants-table th {
      background: #fafafa;
      font-weight: 600;
      color: #333;
      font-size: 13px;
    }
    
    .variants-table tr:hover {
      background: #f5f5f5;
    }
    
    .type-tag {
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 500;
    }
    
    .type-snv { background: #e6f7ff; color: #1890ff; }
    .type-cnv { background: #f6ffed; color: #52c41a; }
    .type-fusion { background: #fff7e6; color: #fa8c16; }
    
    .status-tag {
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 11px;
    }
    
    .status-0, .status-1 { background: #f0f0f0; color: #666; }
    .status-2 { background: #f6ffed; color: #52c41a; }
    .status-3 { background: #fff7e6; color: #fa8c16; }
    
    .significance {
      font-size: 12px;
      color: #333;
    }
    
    .notes {
      font-size: 12px;
      color: #999;
      cursor: help;
    }
    
    .actions {
      display: flex;
      gap: 8px;
    }
    
    .btn-primary {
      padding: 8px 16px;
      background: #1890ff;
      color: #fff;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-size: 14px;
    }
    
    .btn-primary:hover:not(:disabled) {
      background: #40a9ff;
    }
    
    .btn-primary:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
    
    .btn-success {
      padding: 8px 16px;
      background: #52c41a;
      color: #fff;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-size: 14px;
    }
    
    .btn-success:hover:not(:disabled) {
      background: #73d13d;
    }
    
    .btn-default {
      padding: 8px 16px;
      background: #fff;
      color: #333;
      border: 1px solid #d9d9d9;
      border-radius: 4px;
      cursor: pointer;
      font-size: 14px;
    }
    
    .btn-default:hover {
      border-color: #1890ff;
      color: #1890ff;
    }
    
    .btn-link {
      background: none;
      border: none;
      color: #1890ff;
      cursor: pointer;
      padding: 4px 8px;
      font-size: 13px;
    }
    
    .btn-link:hover {
      text-decoration: underline;
    }
    
    .btn-danger-link {
      background: none;
      border: none;
      color: #ff4d4f;
      cursor: pointer;
      padding: 4px 8px;
      font-size: 13px;
    }
    
    .btn-danger-link:hover {
      text-decoration: underline;
    }
    
    .empty {
      text-align: center;
      padding: 48px;
      color: #999;
    }
    
    /* 模态框样式 */
    .modal-overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 1000;
    }
    
    .modal-content {
      background: #fff;
      border-radius: 8px;
      width: 600px;
      max-height: 80vh;
      overflow-y: auto;
    }
    
    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 16px 24px;
      border-bottom: 1px solid #f0f0f0;
    }
    
    .modal-header h3 {
      margin: 0;
      font-size: 16px;
    }
    
    .close-btn {
      background: none;
      border: none;
      font-size: 20px;
      cursor: pointer;
      color: #999;
    }
    
    .modal-body {
      padding: 24px;
    }
    
    .modal-footer {
      display: flex;
      justify-content: flex-end;
      gap: 12px;
      padding: 16px 24px;
      border-top: 1px solid #f0f0f0;
    }
    
    .form-group {
      margin-bottom: 16px;
    }
    
    .form-group label {
      display: block;
      margin-bottom: 8px;
      font-size: 14px;
      color: #333;
    }
    
    .form-group .required {
      color: #ff4d4f;
    }
    
    .form-group input,
    .form-group select {
      width: 100%;
      padding: 8px 12px;
      border: 1px solid #d9d9d9;
      border-radius: 4px;
      font-size: 14px;
    }
    
    .form-group input:focus,
    .form-group select:focus {
      outline: none;
      border-color: #1890ff;
    }
    
    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
    }
    
    .form-group.full-width {
      grid-column: 1 / -1;
    }
  `]
})
export class NgsLevel1Component implements OnInit {
  sample = signal<NgsSample | null>(null);
  variants = signal<NgsSampleVariant[]>([]);
  loading = signal(true);
  submitting = signal(false);
  savingVariant = signal(false);
  activeTab = signal<'all' | 'snv' | 'cnv' | 'fusion'>('all');
  editModalVisible = signal(false);
  editingVariant = signal<NgsSampleVariant | null>(null);
  
  editForm: any = {
    variant_type: 'snv',
    data: {}
  };

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private api: NgsApiService,
    private auth: NgsAuthService,
    private message: NzMessageService
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id) {
      this.loadSample(id);
    }
  }

  loadSample(id: number): void {
    this.loading.set(true);
    this.api.getSample(id).subscribe({
      next: (sample) => {
        this.sample.set(sample);
        this.variants.set(sample.ngs_sample_variants || []);
        this.loading.set(false);
      },
      error: (error) => {
        this.message.error('加载样本失败: ' + (error.error?.error || '网络错误'));
        this.loading.set(false);
      }
    });
  }

  getVariantsByType(type: string): NgsSampleVariant[] {
    return this.variants().filter(v => v.variant_type === type);
  }

  getFilteredVariants(): NgsSampleVariant[] {
    if (this.activeTab() === 'all') {
      return this.variants();
    }
    return this.getVariantsByType(this.activeTab());
  }

  showAddVariantModal(): void {
    this.editingVariant.set(null);
    this.editForm = {
      variant_type: 'snv',
      data: {}
    };
    this.editModalVisible.set(true);
  }

  editVariant(variant: NgsSampleVariant): void {
    this.editingVariant.set(variant);
    this.editForm = {
      variant_type: variant.variant_type,
      data: { ...variant.variant_data }
    };
    this.editModalVisible.set(true);
  }

  closeEditModal(): void {
    this.editModalVisible.set(false);
    this.editingVariant.set(null);
  }

  saveVariant(): void {
    const sampleId = this.sample()!.id;
    this.savingVariant.set(true);

    if (this.editingVariant()) {
      // 更新
      this.api.updateVariant(sampleId, this.editingVariant()!.id, this.editForm.data).subscribe({
        next: (result) => {
          this.message.success('变异更新成功');
          this.loadSample(sampleId);
          this.closeEditModal();
          this.savingVariant.set(false);
        },
        error: (error) => {
          this.message.error('更新失败: ' + (error.error?.error || '网络错误'));
          this.savingVariant.set(false);
        }
      });
    } else {
      // 新增
      this.api.createVariant(sampleId, this.editForm.variant_type, this.editForm.data).subscribe({
        next: (result) => {
          this.message.success('变异新增成功');
          this.loadSample(sampleId);
          this.closeEditModal();
          this.savingVariant.set(false);
        },
        error: (error) => {
          this.message.error('新增失败: ' + (error.error?.error || '网络错误'));
          this.savingVariant.set(false);
        }
      });
    }
  }

  deleteVariant(variant: NgsSampleVariant): void {
    if (!confirm(`确定删除变异 ${variant.gene} ${variant.variant_name} 吗？`)) return;

    const sampleId = this.sample()!.id;
    this.api.deleteVariant(sampleId, variant.id).subscribe({
      next: () => {
        this.message.success('删除成功');
        this.loadSample(sampleId);
      },
      error: (error) => {
        this.message.error('删除失败: ' + (error.error?.error || '网络错误'));
      }
    });
  }

  reannotateVariant(variant: NgsSampleVariant): void {
    const sampleId = this.sample()!.id;
    this.api.reannotateVariant(sampleId, variant.id).subscribe({
      next: (result) => {
        this.message.success('重新注释完成');
        this.loadSample(sampleId);
      },
      error: (error) => {
        this.message.error('重新注释失败: ' + (error.error?.error || '网络错误'));
      }
    });
  }

  submitAnalysis(): void {
    if (!confirm('确定提交一级分析吗？提交后将进入二级审核流程。')) return;

    const sampleId = this.sample()!.id;
    const userId = this.auth.currentUser()?.id || 1;
    
    this.submitting.set(true);
    this.api.finishLevel1(sampleId, userId).subscribe({
      next: () => {
        this.message.success('提交成功，已进入二级审核');
        this.router.navigate(['/ngs/samples']);
      },
      error: (error) => {
        this.message.error('提交失败: ' + (error.error?.error || '网络错误'));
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