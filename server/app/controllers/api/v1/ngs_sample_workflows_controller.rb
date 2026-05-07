# 样本分析流程API - 一级分析、二级分析、签发
class Api::V1::NgsSampleWorkflowsController < ApplicationController
  skip_before_action :verify_authenticity_token
  before_action :set_ngs_sample
  
  # POST /api/v1/ngs_samples/:ngs_sample_id/start_level1
  def start_level1
    user_id = params[:user_id] || 1
    
    if @ngs_sample.pending_level1?
      if @ngs_sample.locked? && !@ngs_sample.locked_by?(user_id)
        return render json: { error: '样本已被其他用户锁定' }, status: :conflict
      end
      
      @ngs_sample.start_level1!(user_id)
      render json: { message: '开始一级分析', sample: @ngs_sample.as_json(methods: [:status_name]) }
    else
      render json: { error: "当前状态#{@ngs_sample.status_name}，无法开始一级分析" }, status: :unprocessable_entity
    end
  end
  
  # POST /api/v1/ngs_samples/:ngs_sample_id/finish_level1
  def finish_level1
    user_id = params[:user_id] || 1
    
    if @ngs_sample.level1_processing? && @ngs_sample.locked_by?(user_id)
      @ngs_sample.finish_level1!
      render json: { message: '一级分析完成，提交审核', sample: @ngs_sample.as_json(methods: [:status_name]) }
    else
      render json: { error: '无法提交' }, status: :unprocessable_entity
    end
  end
  
  # POST /api/v1/ngs_samples/:ngs_sample_id/start_level2
  def start_level2
    user_id = params[:user_id] || 1
    
    if @ngs_sample.pending_level2?
      if @ngs_sample.locked? && !@ngs_sample.locked_by?(user_id)
        return render json: { error: '样本已被其他用户锁定' }, status: :conflict
      end
      
      @ngs_sample.start_level2!(user_id)
      render json: { message: '开始二级分析', sample: @ngs_sample.as_json(methods: [:status_name]) }
    else
      render json: { error: "当前状态#{@ngs_sample.status_name}，无法开始二级分析" }, status: :unprocessable_entity
    end
  end
  
  # POST /api/v1/ngs_samples/:ngs_sample_id/reject_level2
  def reject_level2
    user_id = params[:user_id] || 1
    reason = params[:reason]
    back_to = params[:back_to] || 'pending_level1'
    
    unless reason.present?
      return render json: { error: '驳回原因不能为空' }, status: :unprocessable_entity
    end
    
    if @ngs_sample.level2_processing? && @ngs_sample.locked_by?(user_id)
      back_status = back_to == 'level1_processing' ? NgsSample::STATUS[:level1_processing] : NgsSample::STATUS[:pending_level1]
      @ngs_sample.reject_level2!(user_id, reason, back_status)
      render json: { message: '已驳回', sample: @ngs_sample.as_json(methods: [:status_name]) }
    else
      render json: { error: '无法驳回' }, status: :unprocessable_entity
    end
  end
  
  # POST /api/v1/ngs_samples/:ngs_sample_id/finish_level2
  def finish_level2
    user_id = params[:user_id] || 1
    
    if @ngs_sample.level2_processing? && @ngs_sample.locked_by?(user_id)
      @ngs_sample.finish_level2!
      render json: { message: '二级分析完成，等待签发', sample: @ngs_sample.as_json(methods: [:status_name]) }
    else
      render json: { error: '无法完成' }, status: :unprocessable_entity
    end
  end
  
  # POST /api/v1/ngs_samples/:ngs_sample_id/sign
  def sign
    user_id = params[:user_id] || 1
    
    if @ngs_sample.pending_sign?
      @ngs_sample.sign!(user_id)
      
      # 生成报告
      report = NgsSampleReportService.new(@ngs_sample).generate_and_save(user_id)
      
      render json: { 
        message: '签发完成', 
        sample: @ngs_sample.as_json(methods: [:status_name]),
        report: report
      }
    else
      render json: { error: "当前状态#{@ngs_sample.status_name}，无法签发" }, status: :unprocessable_entity
    end
  end
  
  private
  
  def set_ngs_sample
    @ngs_sample = NgsSample.find(params[:ngs_sample_id])
  end
end
