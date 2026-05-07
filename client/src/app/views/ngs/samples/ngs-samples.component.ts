import { Component, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NgsApiService, NgsSample } from '@app/core/services/ngs-api.service';
import { NgsAuthService } from '@app/core/services/ngs-auth.service';

@Component({
  selector: 'app-ngs-samples',
  standalone: true,
  imports: [],
  template: `
    <div class="samples-container">
      <!-- 顶部操作栏 -->
      <div class="header">
        <h1>样本管理</h1>
        <div class="header-actions">
          <input 
            type="file" 
            #fileInput 
            accept=".xlsx,.xls"
            (change)="onFileSelected($event)"
            style="display: none">
          <button class="btn-primary" (click)="fileInput.click()" [disabled]="uploading">
            @if (uploading) {
              上传中...
            } @else {
              📥 导入Excel
            }
          </button>
        </div>
      </div>

      <!-- 筛选栏 -->
      <div class="filters">
        <div class="filter-group">
          <label>状态筛选：</label>
          <select [(ngModel)]="statusFilter" (change)="loadSamples()">
            <option [value]="undefined">全部状态</option>
            @for (status of statusOptions; track status.value) {
              <option [value]="status.value">{{ status.label }}</option>
            }
          </select>
        </div>
        <div class="filter-group">
          <input 
            type="text" 
            [(ngModel)]="searchText"
            (keyup.enter)="loadSamples()"
            placeholder="搜索样本ID/患者姓名/患者ID"
            class="search-input">
        </div>
      </div>

      <!-- 样本列表 -->
      <div class="table-container">
        @if (loading) {
          <div class="loading">加载中...</div>
        } @else if (samples().length === 0) {
          <div class="empty">暂无样本数据</div>
        } @else {
          <table class="samples-table">
            <thead>
              <tr>
                <th>样本ID</th>
                <th>患者姓名</th>
                <th>癌症类型</th>
                <th>变异数</th>
                <th>状态</th>
                <th>创建时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              @for (sample of samples(); track sample.id) {
                <tr>
                  <td><strong>{{ sample.sample_id }}</strong></td>
                  <td>{{ sample.patient_name }}</td>
                  <td>{{ sample.cancer_type }} {{ sample.cancer_subtype ? '/' + sample.cancer_subtype : '' }}</td>
                  <td>
                    <span class="variant-count">
                      {{ sample.variant_summary?.total || 0 }}
                      <small>(SNV:{{ sample.variant_summary?.snv || 0 }} CNV:{{ sample.variant_summary?.cnv || 0 }} Fusion:{{ sample.variant_summary?.fusion || 0 }})</small>
                    </span>
                  </td>
                  <td>
                    <span 
                      class="status-tag" 
                      [style.background]="sample.status_color"
                      [style.color]="getContrastColor(sample.status_color)">
                      {{ sample.status_name }}
                    </span>
                  </td>
                  <td>{{ formatDate(sample.created_at) }}</td>
                  <td class="actions">
                    <button class="btn-link" (click)="viewSample(sample)">查看</button>
                    @if (sample.status === 2) {
                      <button class="btn-action" (click)="startLevel1(sample)">开始分析</button>
                    }
                    @if (sample.status === 0) {
                      <button class="btn-danger" (click)="deleteSample(sample)">删除</button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>

          <!-- 分页 -->
          <div class="pagination">
            <button 
              [disabled]="pagination().page <= 1" 
              (click)="goToPage(pagination().page - 1)">
              上一页
            </button>
            <span>第 {{ pagination().page }} / {{ pagination().total_pages }} 页，共 {{ pagination().total }} 条</span>
            <button 
              [disabled]="pagination().page >= pagination().total_pages" 
              (click)="goToPage(pagination().page + 1)">
              下一页
            </button>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .samples-container {
      padding: 24px;
      background: #f5f5f5;
      min-height: calc(100vh - 64px);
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
      color: #333;
    }
    
    .header-actions {
      display: flex;
      gap: 12px;
    }
    
    .btn-primary {
      padding: 10px 20px;
      background: #1890ff;
      color: #fff;
      border: none;
      border-radius: 6px;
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
    
    .filters {
      background: #fff;
      padding: 16px;
      border-radius: 8px;
      margin-bottom: 16px;
      display: flex;
      gap: 24px;
      align-items: center;
    }
    
    .filter-group {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    
    .filter-group label {
      color: #666;
    }
    
    .filter-group select,
    .search-input {
      padding: 8px 12px;
      border: 1px solid #d9d9d9;
      border-radius: 4px;
      font-size: 14px;
      min-width: 200px;
    }
    
    .search-input {
      width: 300px;
    }
    
    .table-container {
      background: #fff;
      border-radius: 8px;
      padding: 16px;
    }
    
    .samples-table {
      width: 100%;
      border-collapse: collapse;
    }
    
    .samples-table th,
    .samples-table td {
      padding: 12px;
      text-align: left;
      border-bottom: 1px solid #f0f0f0;
    }
    
    .samples-table th {
      background: #fafafa;
      font-weight: 600;
      color: #333;
    }
    
    .samples-table tr:hover {
      background: #f5f5f5;
    }
    
    .status-tag {
      padding: 4px 12px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 500;
    }
    
    .variant-count small {
      color: #999;
      margin-left: 4px;
    }
    
    .actions {
      display: flex;
      gap: 8px;
    }
    
    .btn-link {
      background: none;
      border: none;
      color: #1890ff;
      cursor: pointer;
      padding: 4px 8px;
    }
    
    .btn-link:hover {
      text-decoration: underline;
    }
    
    .btn-action {
      padding: 4px 12px;
      background: #52c41a;
      color: #fff;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-size: 12px;
    }
    
    .btn-danger {
      padding: 4px 12px;
      background: #ff4d4f;
      color: #fff;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-size: 12px;
    }
    
    .pagination {
      margin-top: 16px;
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 16px;
    }
    
    .pagination button {
      padding: 8px 16px;
      border: 1px solid #d9d9d9;
      background: #fff;
      border-radius: 4px;
      cursor: pointer;
    }
    
    .pagination button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    
    .loading,
    .empty {
      text-align: center;
      padding: 48px;
      color: #999;
    }
  `]
})
export class NgsSamplesComponent implements OnInit {
  samples = signal<NgsSample[]>([]);
  pagination = signal({ page: 1, per_page: 20, total: 0, total_pages: 0 });
  
  loading = false;
  uploading = false;
  searchText = '';
  statusFilter: number | undefined;
  
  statusOptions = [
    { value: 0, label: '已导入' },
    { value: 2, label: '待一级分析' },
    { value: 3, label: '一级分析中' },
    { value: 4, label: '待二级分析' },
    { value: 5, label: '二级分析中' },
    { value: 6, label: '待签发' },
    { value: 7, label: '已完成' }
  ];

  constructor(
    private api: NgsApiService,
    private auth: NgsAuthService,
    private message: NzMessageService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadSamples();
  }

  loadSamples(): void {
    this.loading = true;
    const params: any = {
      page: this.pagination().page,
      per_page: this.pagination().per_page
    };
    
    if (this.statusFilter !== undefined) {
      params.status = this.statusFilter;
    }
    if (this.searchText) {
      params.search = this.searchText;
    }

    this.api.getSamples(params).subscribe({
      next: (result) => {
        this.samples.set(result.samples || []);
        if (result.pagination) {
          this.pagination.set(result.pagination);
        }
        this.loading = false;
      },
      error: (error) => {
        this.message.error('加载样本失败: ' + (error.error?.error || '网络错误'));
        this.loading = false;
      }
    });
  }

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (!file) return;

    this.uploading = true;
    this.api.importExcel(file).subscribe({
      next: (result) => {
        this.message.success(`导入成功！样本ID: ${result.sample_id}，变异数: ${result.variants_count}`);
        this.uploading = false;
        // 自动触发注释
        this.loadSamples();
        // 找到刚导入的样本并触发注释
        setTimeout(() => {
          const newSample = this.samples().find(s => s.sample_id === result.sample_id);
          if (newSample) {
            this.annotateSample(newSample);
          }
        }, 500);
      },
      error: (error) => {
        this.message.error('导入失败: ' + (error.error?.error || '请检查文件格式'));
        this.uploading = false;
      }
    });
    
    // 清空文件选择
    event.target.value = '';
  }

  annotateSample(sample: NgsSample): void {
    this.api.annotateSample(sample.id).subscribe({
      next: (result) => {
        this.message.success(`注释完成: ${result.annotation_result.annotated}个已注释, ${result.annotation_result.need_evidence}个需补证`);
        this.loadSamples();
      },
      error: (error) => {
        this.message.error('注释失败: ' + (error.error?.error || '网络错误'));
      }
    });
  }

  viewSample(sample: NgsSample): void {
    // 根据状态跳转到不同页面
    if (sample.status === 3) {
      this.router.navigate(['/ngs/level1', sample.id]);
    } else if (sample.status === 5) {
      this.router.navigate(['/ngs/level2', sample.id]);
    } else if (sample.status === 6) {
      this.router.navigate(['/ngs/sign', sample.id]);
    } else {
      this.router.navigate(['/ngs/samples', sample.id]);
    }
  }

  startLevel1(sample: NgsSample): void {
    const userId = this.auth.currentUser()?.id || 1;
    this.api.startLevel1(sample.id, userId).subscribe({
      next: () => {
        this.message.success('已开始一级分析');
        this.router.navigate(['/ngs/level1', sample.id]);
      },
      error: (error) => {
        this.message.error(error.error?.error || '操作失败');
      }
    });
  }

  deleteSample(sample: NgsSample): void {
    if (!confirm(`确定删除样本 ${sample.sample_id} 吗？`)) return;
    
    this.api.deleteSample(sample.id).subscribe({
      next: () => {
        this.message.success('删除成功');
        this.loadSamples();
      },
      error: (error) => {
        this.message.error(error.error?.error || '删除失败');
      }
    });
  }

  goToPage(page: number): void {
    this.pagination.update(p => ({ ...p, page }));
    this.loadSamples();
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleString('zh-CN');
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