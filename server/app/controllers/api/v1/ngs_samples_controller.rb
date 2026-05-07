# NgsSamplesController - 样本管理+工作流API
class Api::V1::NgsSamplesController < ApplicationController
  skip_before_action :verify_authenticity_token
  before_action :set_ngs_sample, only: [:show, :update, :destroy, :annotate, :preview,
    :start_level1, :finish_level1, :start_level2, :reject_level2, :finish_level2, :sign]
  
  # GET /api/v1/ngs_samples
  def index
    @ngs_samples = NgsSample.order(created_at: :desc)
    
    # 筛选
    @ngs_samples = @ngs_samples.where(status: params[:status]) if params[:status].present?
    @ngs_samples = @ngs_samples.where('cancer_type ILIKE ?', "%#{params[:cancer_type]}%") if params[:cancer_type].present?
    
    if params[:search].present?
      search = "%#{params[:search]}%"
      @ngs_samples = @ngs_samples.where(
        'sample_id ILIKE ? OR patient_name ILIKE ? OR patient_id ILIKE ?',
        search, search, search
      )
    end
    
    # 分页
    page = (params[:page] || 1).to_i
    per_page = (params[:per_page] || 20).to_i
    total = @ngs_samples.count
    @ngs_samples = @ngs_samples.offset((page - 1) * per_page).limit(per_page)
    
    render json: {
      samples: @ngs_samples.as_json(methods: [:status_name, :status_color, :variant_summary]),
      pagination: { page: page, per_page: per_page, total: total, total_pages: (total.to_f / per_page).ceil }
    }
  end
  
  # GET /api/v1/ngs_samples/:id
  def show
    render json: @ngs_sample.as_json(
      methods: [:status_name, :status_color, :variant_summary],
      include: {
        ngs_sample_variants: {
          methods: [:annotation_status_name, :gene, :variant_name],
          include: :ngs_variant_annotation
        }
      }
    )
  end
  
  # POST /api/v1/ngs_samples
  def create
    @ngs_sample = NgsSample.new(ngs_sample_params)
    if @ngs_sample.save
      render json: @ngs_sample, status: :created
    else
      render json: { errors: @ngs_sample.errors.full_messages }, status: :unprocessable_entity
    end
  end
  
  # POST /api/v1/ngs_samples/import_excel
  def import_excel
    file = params[:file]
    return render json: { error: '请上传文件' }, status: :bad_request unless file
    
    begin
      result = NgsSampleImportService.new(file).import
      if result[:success]
        render json: { message: '导入成功', sample_id: result[:sample_id], variants_count: result[:variants_count] }
      else
        render json: { error: result[:error] }, status: :unprocessable_entity
      end
    rescue => e
      render json: { error: "导入失败: #{e.message}" }, status: :internal_server_error
    end
  end
  
  # POST /api/v1/ngs_samples/:id/annotate
  def annotate
    result = NgsSampleAnnotationService.new(@ngs_sample).annotate
    render json: {
      message: '注释完成',
      sample: @ngs_sample.reload.as_json(methods: [:status_name, :variant_summary]),
      annotation_result: result
    }
  rescue => e
    render json: { error: "注释失败: #{e.message}" }, status: :internal_server_error
  end
  
  # GET /api/v1/ngs_samples/:id/preview
  def preview
    html = NgsSampleReportService.new(@ngs_sample).generate_html
    render json: { html: html }
  end
  
  # ========== 工作流操作 ==========
  
  # POST /api/v1/ngs_samples/:id/start_level1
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
  
  # POST /api/v1/ngs_samples/:id/finish_level1
  def finish_level1
    user_id = params[:user_id] || 1
    if @ngs_sample.level1_processing? && @ngs_sample.locked_by?(user_id)
      @ngs_sample.finish_level1!
      render json: { message: '一级分析完成，提交审核', sample: @ngs_sample.as_json(methods: [:status_name]) }
    else
      render json: { error: '无法提交' }, status: :unprocessable_entity
    end
  end
  
  # POST /api/v1/ngs_samples/:id/start_level2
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
  
  # POST /api/v1/ngs_samples/:id/reject_level2
  def reject_level2
    user_id = params[:user_id] || 1
    reason = params[:reason]
    return render json: { error: '驳回原因不能为空' }, status: :unprocessable_entity unless reason.present?
    
    if @ngs_sample.level2_processing? && @ngs_sample.locked_by?(user_id)
      back_status = params[:back_to] == 'level1_processing' ? NgsSample::STATUS[:level1_processing] : NgsSample::STATUS[:pending_level1]
      @ngs_sample.reject_level2!(user_id, reason, back_status)
      render json: { message: '已驳回', sample: @ngs_sample.as_json(methods: [:status_name]) }
    else
      render json: { error: '无法驳回' }, status: :unprocessable_entity
    end
  end
  
  # POST /api/v1/ngs_samples/:id/finish_level2
  def finish_level2
    user_id = params[:user_id] || 1
    if @ngs_sample.level2_processing? && @ngs_sample.locked_by?(user_id)
      @ngs_sample.finish_level2!
      render json: { message: '二级分析完成，等待签发', sample: @ngs_sample.as_json(methods: [:status_name]) }
    else
      render json: { error: '无法完成' }, status: :unprocessable_entity
    end
  end
  
  # POST /api/v1/ngs_samples/:id/sign
  def sign
    user_id = params[:user_id] || 1
    if @ngs_sample.pending_sign?
      @ngs_sample.sign!(user_id)
      report = NgsSampleReportService.new(@ngs_sample).generate_and_save(user_id)
      render json: { message: '签发完成', sample: @ngs_sample.as_json(methods: [:status_name]), report: report }
    else
      render json: { error: "当前状态#{@ngs_sample.status_name}，无法签发" }, status: :unprocessable_entity
    end
  end
  
  # DELETE /api/v1/ngs_samples/:id
  def destroy
    if @ngs_sample.imported?
      @ngs_sample.destroy
      render json: { message: '删除成功' }
    else
      render json: { error: '只能删除已导入状态的样本' }, status: :unprocessable_entity
    end
  end
  
  private
  
  def set_ngs_sample
    @ngs_sample = NgsSample.find(params[:id])
  end
  
  def ngs_sample_params
    params.require(:ngs_sample).permit(
      :sample_id, :patient_name, :patient_id, :gender, :age,
      :sample_type, :cancer_type, :cancer_subtype, :panel_name,
      :sequencing_date, :laboratory, :submitter_id
    )
  end
end
