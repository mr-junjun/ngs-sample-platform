# NgsAuthController - NGS平台本地认证
# 支持账号密码登录，返回用户信息+NGS角色
class NgsAuthController < ApplicationController
  skip_before_action :authenticate_user!, raise: false
  skip_before_action :verify_authenticity_token
  
  # POST /api/ngs/login
  def login
    email = params[:email].to_s.strip
    password = params[:password].to_s
    
    user = User.find_by(email: email)
    
    if user && user.authenticate(password)
      sign_in(user)
      render json: {
        status: 'ok',
        user: {
          id: user.id,
          email: user.email,
          name: user.name || user.username,
          username: user.username,
          ngs_roles: user.ngs_roles_list,
          civic_role: user.role
        },
        token: generate_token(user)
      }
    else
      render json: { status: 'error', message: '邮箱或密码错误' }, status: 401
    end
  end
  
  # GET /api/ngs/me
  def me
    if current_user
      render json: {
        id: current_user.id,
        email: current_user.email,
        name: current_user.name || current_user.username,
        username: current_user.username,
        ngs_roles: current_user.ngs_roles_list,
        civic_role: current_user.role
      }
    else
      render json: { error: '未登录' }, status: 401
    end
  end
  
  # POST /api/ngs/logout
  def logout
    sign_out
    render json: { status: 'ok', message: '已退出登录' }
  end
  
  # POST /api/ngs/register (可选：允许自注册)
  def register
    email = params[:email].to_s.strip
    password = params[:password].to_s
    name = params[:name].to_s.strip
    
    if User.exists?(email: email)
      render json: { status: 'error', message: '邮箱已存在' }, status: 400
      return
    end
    
    if password.length < 8
      render json: { status: 'error', message: '密码至少8位' }, status: 400
      return
    end
    
    user = User.create!(
      email: email,
      password: password,
      password_confirmation: password,
      name: name,
      username: name.gsub(/[@#\s]/, '').downcase,
      role: 'curator',
      ngs_roles: User::NGS_ROLES[:submitter] # 默认只给提交人角色
    )
    
    sign_in(user)
    render json: {
      status: 'ok',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        username: user.username,
        ngs_roles: user.ngs_roles_list,
        civic_role: user.role
      }
    }
  end
  
  private
  
  def generate_token(user)
    # 简单token：用户ID+时间戳的base64
    payload = "#{user.id}:#{Time.now.to_i}:#{SecureRandom.hex(8)}"
    Base64.encode64(payload).strip
  end
end