import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { NgsAuthService } from '@app/core/services/ngs-auth.service';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-ngs-login',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="login-container">
      <div class="login-card">
        <div class="login-header">
          <h1>🧬 NGS样本分析平台</h1>
          <p class="subtitle">精准医学检测结果解读系统</p>
        </div>
        
        <form (ngSubmit)="onSubmit()" #loginForm="ngForm">
          <div class="form-group">
            <label>邮箱地址</label>
            <input 
              type="email" 
              [(ngModel)]="email" 
              name="email"
              placeholder="请输入邮箱"
              required
              class="form-input">
          </div>
          
          <div class="form-group">
            <label>密码</label>
            <input 
              type="password" 
              [(ngModel)]="password" 
              name="password"
              placeholder="请输入密码"
              required
              class="form-input">
          </div>
          
          @if (errorMessage) {
            <div class="error-message">
              {{ errorMessage }}
            </div>
          }
          
          <button 
            type="submit" 
            [disabled]="loading || !email || !password"
            class="login-btn">
            @if (loading) {
              登录中...
            } @else {
              登 录
            }
          </button>
        </form>
        
        <div class="login-footer">
          <p>测试账号: ngs@test.com / test1234</p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .login-container {
      min-height: 100vh;
      display: flex;
      justify-content: center;
      align-items: center;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      padding: 20px;
    }
    
    .login-card {
      background: #fff;
      border-radius: 16px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
      padding: 48px;
      width: 100%;
      max-width: 420px;
    }
    
    .login-header {
      text-align: center;
      margin-bottom: 36px;
    }
    
    .login-header h1 {
      font-size: 24px;
      color: #333;
      margin: 0 0 8px 0;
    }
    
    .subtitle {
      color: #888;
      margin: 0;
    }
    
    .form-group {
      margin-bottom: 24px;
    }
    
    .form-group label {
      display: block;
      margin-bottom: 8px;
      color: #555;
      font-weight: 500;
    }
    
    .form-input {
      width: 100%;
      padding: 14px 18px;
      border: 2px solid #e0e0e0;
      border-radius: 10px;
      font-size: 16px;
      transition: border-color 0.2s;
      box-sizing: border-box;
    }
    
    .form-input:focus {
      outline: none;
      border-color: #667eea;
    }
    
    .error-message {
      background: #fff2f0;
      border: 1px solid #ffccc7;
      border-radius: 8px;
      padding: 12px;
      margin-bottom: 20px;
      color: #ff4d4f;
      font-size: 14px;
    }
    
    .login-btn {
      width: 100%;
      padding: 16px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: #fff;
      border: none;
      border-radius: 10px;
      font-size: 18px;
      font-weight: 600;
      cursor: pointer;
      transition: transform 0.2s;
    }
    
    .login-btn:hover:not(:disabled) {
      transform: translateY(-2px);
    }
    
    .login-btn:disabled {
      opacity: 0.7;
      cursor: not-allowed;
    }
    
    .login-footer {
      margin-top: 20px;
      text-align: center;
    }
    
    .login-footer p {
      color: #999;
      font-size: 13px;
      margin: 0;
    }
  `]
})
export class NgsLoginComponent {
  email = '';
  password = '';
  loading = false;
  errorMessage = '';

  constructor(
    private authService: NgsAuthService,
    private router: Router
  ) {}

  onSubmit(): void {
    if (!this.email || !this.password) return;

    this.loading = true;
    this.errorMessage = '';

    this.authService.login(this.email, this.password).subscribe({
      next: (response) => {
        if (response.status === 'ok') {
          this.router.navigate(['/ngs/samples']);
        } else {
          this.errorMessage = response.message || '登录失败';
          this.loading = false;
        }
      },
      error: (error) => {
        this.errorMessage = error.error?.message || '登录失败，请检查网络';
        this.loading = false;
      }
    });
  }
}