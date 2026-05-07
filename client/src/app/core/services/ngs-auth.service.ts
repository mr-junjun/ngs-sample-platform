import { Injectable, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap, map } from 'rxjs';

export interface NgsUser {
  id: number;
  email: string;
  name: string;
  username: string;
  ngs_roles: string[];
  civic_role: string;
}

export interface LoginResponse {
  status: 'ok' | 'error';
  user?: NgsUser;
  token?: string;
  message?: string;
}

@Injectable({
  providedIn: 'root'
})
export class NgsAuthService {
  private readonly API_BASE = '/api/v1/ngs';
  
  // 使用signal管理用户状态
  currentUser = signal<NgsUser | null>(null);
  isLoggedIn = computed(() => this.currentUser() !== null);
  
  // 角色检查
  isSubmitter = computed(() => this.currentUser()?.ngs_roles?.includes('submitter') ?? false);
  isReviewer = computed(() => this.currentUser()?.ngs_roles?.includes('reviewer') ?? false);
  isSigner = computed(() => this.currentUser()?.ngs_roles?.includes('signer') ?? false);
  
  constructor(
    private http: HttpClient,
    private router: Router
  ) {
    // 初始化时检查本地存储的登录状态
    this.checkSession();
  }
  
  /**
   * 登录
   */
  login(email: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.API_BASE}/login`, {
      email,
      password
    }).pipe(
      tap(response => {
        if (response.status === 'ok' && response.user) {
          this.currentUser.set(response.user);
          // 存储token到localStorage
          if (response.token) {
            localStorage.setItem('ngs_token', response.token);
          }
          localStorage.setItem('ngs_user', JSON.stringify(response.user));
        }
      })
    );
  }
  
  /**
   * 退出登录
   */
  logout(): Observable<any> {
    return this.http.post(`${this.API_BASE}/logout`, {}).pipe(
      tap(() => {
        this.currentUser.set(null);
        localStorage.removeItem('ngs_token');
        localStorage.removeItem('ngs_user');
        this.router.navigate(['/ngs/login']);
      })
    );
  }
  
  /**
   * 获取当前用户信息
   */
  me(): Observable<NgsUser> {
    return this.http.get<NgsUser>(`${this.API_BASE}/me`).pipe(
      tap(user => {
        this.currentUser.set(user);
        localStorage.setItem('ngs_user', JSON.stringify(user));
      })
    );
  }
  
  /**
   * 注册新用户
   */
  register(email: string, password: string, name: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.API_BASE}/register`, {
      email,
      password,
      name
    }).pipe(
      tap(response => {
        if (response.status === 'ok' && response.user) {
          this.currentUser.set(response.user);
          if (response.token) {
            localStorage.setItem('ngs_token', response.token);
          }
          localStorage.setItem('ngs_user', JSON.stringify(response.user));
        }
      })
    );
  }
  
  /**
   * 检查本地存储的登录状态
   */
  private checkSession(): void {
    const storedUser = localStorage.getItem('ngs_user');
    if (storedUser) {
      try {
        const user = JSON.parse(storedUser) as NgsUser;
        this.currentUser.set(user);
        // 验证session有效性
        this.me().subscribe({
          error: () => {
            // session失效，清除本地存储
            this.currentUser.set(null);
            localStorage.removeItem('ngs_token');
            localStorage.removeItem('ngs_user');
          }
        });
      } catch {
        localStorage.removeItem('ngs_user');
      }
    }
  }
  
  /**
   * 检查是否有指定角色
   */
  hasRole(role: 'submitter' | 'reviewer' | 'signer'): boolean {
    return this.currentUser()?.ngs_roles?.includes(role) ?? false;
  }
  
  /**
   * 便捷方法：是否可以签发
   */
  canSign(): boolean {
    return this.isReviewer() || this.isSigner();
  }
}