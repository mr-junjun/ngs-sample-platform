# NgsSampleVariant Model - 样本变异
# 存储在civic_local数据库
class NgsSampleVariant < LocalRecord
  self.table_name = 'ngs_sample_variants'
  
  ANNOTATION_STATUS = {
    pending: 0,      # 待注释
    annotating: 1,   # 注释中
    annotated: 2,    # 已注释
    need_evidence: 3 # 需补证
  }.freeze
  
  ANNOTATION_STATUS_NAMES = {
    0 => '待注释',
    1 => '注释中',
    2 => '已注释',
    3 => '需补证'
  }.freeze
  
  # 关联
  belongs_to :ngs_sample, foreign_key: :ngs_sample_id
  has_one :ngs_variant_annotation, foreign_key: :ngs_sample_variant_id, dependent: :destroy
  
  # 验证
  validates :variant_type, presence: true, inclusion: { in: %w[snv cnv fusion] }
  validates :variant_data, presence: true
  
  # 便捷方法访问variant_data
  def gene
    case variant_type
    when 'snv'
      variant_data['gene']
    when 'cnv'
      variant_data['gene']
    when 'fusion'
      "#{variant_data['gene_5prime']}-#{variant_data['gene_3prime']}"
    end
  end
  
  def variant_name
    case variant_type
    when 'snv'
      variant_data['hgvs_p'] || variant_data['hgvs_c']
    when 'cnv'
      variant_data['cnv_type'] == 'Amplification' ? "扩增(x#{variant_data['copy_number']})" : "缺失"
    when 'fusion'
      variant_data['fusion_name']
    end
  end
  
  def annotation_status_name
    ANNOTATION_STATUS_NAMES[annotation_status]
  end
  
  def pending?
    annotation_status == ANNOTATION_STATUS[:pending]
  end
  
  def annotated?
    annotation_status == ANNOTATION_STATUS[:annotated]
  end
  
  def need_evidence?
    annotation_status == ANNOTATION_STATUS[:need_evidence]
  end
  
  # 更新注释状态
  def start_annotation!
    update!(annotation_status: ANNOTATION_STATUS[:annotating])
  end
  
  def finish_annotation!
    update!(annotation_status: ANNOTATION_STATUS[:annotated])
  end
  
  def need_evidence!(notes)
    update!(
      annotation_status: ANNOTATION_STATUS[:need_evidence],
      annotation_notes: notes
    )
  end
end
