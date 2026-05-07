# NgsVariantsController - 变异编辑API
# 支持增删改变异
class Api::V1::NgsVariantsController < ApplicationController
  skip_before_action :verify_authenticity_token
  before_action :set_ngs_sample
  before_action :set_variant, only: [:show, :update, :destroy, :reannotate]
  
  # GET /api/v1/ngs_samples/:ngs_sample_id/variants
  def index
    variants = @ngs_sample.ngs_sample_variants.order(:id)
    
    # 类型筛选
    variants = variants.where(variant_type: params[:type]) if params[:type].present?
    
    # 注释状态筛选
    variants = variants.where(annotation_status: params[:status]) if params[:status].present?
    
    render json: {
      variants: variants.as_json(
        methods: [:annotation_status_name, :gene, :variant_name],
        include: :ngs_variant_annotation
      )
    }
  end
  
  # GET /api/v1/ngs_samples/:ngs_sample_id/variants/:id
  def show
    render json: @variant.as_json(
      methods: [:annotation_status_name, :gene, :variant_name],
      include: :ngs_variant_annotation
    )
  end
  
  # POST /api/v1/ngs_samples/:ngs_sample_id/variants
  def create
    variant_type = params[:variant_type]
    variant_data = params[:variant_data] || params[:data]
    
    # 验证必填字段
    unless variant_type.present? && variant_data.present?
      return render json: { error: '缺少variant_type或variant_data' }, status: 400
    end
    
    # 验证variant_type
    unless %w[snv cnv fusion].include?(variant_type)
      return render json: { error: 'variant_type必须是snv/cnv/fusion' }, status: 400
    end
    
    # 验证样本状态（只有一级分析中可编辑）
    unless @ngs_sample.level1_processing?
      return render json: { error: '只有一级分析中状态才可新增变异' }, status: 400
    end
    
    variant = @ngs_sample.ngs_sample_variants.create!(
      variant_type: variant_type,
      variant_data: variant_data.permit!.to_h,
      annotation_status: NgsSampleVariant::ANNOTATION_STATUS[:pending]
    )
    
    # 自动注释新变异
    NgsSampleAnnotationService.new(@ngs_sample).send("annotate_#{variant_type}", variant)
    
    render json: {
      message: '变异新增成功',
      variant: variant.reload.as_json(
        methods: [:annotation_status_name, :gene, :variant_name],
        include: :ngs_variant_annotation
      )
    }, status: :created
  end
  
  # PATCH/PUT /api/v1/ngs_samples/:ngs_sample_id/variants/:id
  def update
    # 验证样本状态
    unless @ngs_sample.level1_processing?
      return render json: { error: '只有一级分析中状态才可编辑变异' }, status: 400
    end
    
    update_data = params[:variant_data] || params[:data]
    
    unless update_data.present?
      return render json: { error: '缺少更新数据' }, status: 400
    end
    
    old_gene = @variant.gene
    old_variant_name = @variant.variant_name
    
    # 更新variant_data
    new_data = @variant.variant_data.merge(update_data.permit!.to_h)
    @variant.update!(variant_data: new_data)
    
    # 如果基因或变异名改变，需要重新注释
    if @variant.gene != old_gene || @variant.variant_name != old_variant_name
      # 清除旧注释
      @variant.ngs_variant_annotation&.destroy
      @variant.update!(
        annotation_status: NgsSampleVariant::ANNOTATION_STATUS[:pending],
        civic_gene_id: nil,
        civic_variant_id: nil,
        civic_mp_id: nil,
        annotation_notes: nil
      )
      
      # 重新注释
      NgsSampleAnnotationService.new(@ngs_sample).send("annotate_#{@variant.variant_type}", @variant)
    end
    
    render json: {
      message: '变异更新成功',
      variant: @variant.reload.as_json(
        methods: [:annotation_status_name, :gene, :variant_name],
        include: :ngs_variant_annotation
      )
    }
  end
  
  # DELETE /api/v1/ngs_samples/:ngs_sample_id/variants/:id
  def destroy
    # 验证样本状态
    unless @ngs_sample.level1_processing?
      return render json: { error: '只有一级分析中状态才可删除变异' }, status: 400
    end
    
    @variant.destroy
    render json: { message: '变异删除成功' }
  end
  
  # POST /api/v1/ngs_samples/:ngs_sample_id/variants/:id/reannotate
  def reannotate
    # 清除旧注释
    @variant.ngs_variant_annotation&.destroy
    @variant.update!(
      annotation_status: NgsSampleVariant::ANNOTATION_STATUS[:annotating],
      civic_gene_id: nil,
      civic_variant_id: nil,
      civic_mp_id: nil,
      annotation_notes: nil
    )
    
    # 重新注释
    NgsSampleAnnotationService.new(@ngs_sample).send("annotate_#{@variant.variant_type}", @variant)
    
    render json: {
      message: '重新注释完成',
      variant: @variant.reload.as_json(
        methods: [:annotation_status_name, :gene, :variant_name],
        include: :ngs_variant_annotation
      )
    }
  end
  
  private
  
  def set_ngs_sample
    @ngs_sample = NgsSample.find(params[:ngs_sample_id])
  end
  
  def set_variant
    @variant = @ngs_sample.ngs_sample_variants.find(params[:id])
  end
end