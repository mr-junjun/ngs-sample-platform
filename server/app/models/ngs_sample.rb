# NgsSample Model - 样本管理
# 存储在civic_local数据库
class NgsSample < LocalRecord
  self.table_name = 'ngs_samples'
  
  # 状态常量
  STATUS = {
    imported: 0,       # 已导入
    annotating: 1,     # 注释中
    pending_level1: 2, # 待一级分析
    level1_processing: 3, # 一级分析中
    pending_level2: 4, # 待二级分析
    level2_processing: 5, # 二级分析中
    pending_sign: 6,   # 待签发
    completed: 7       # 已完成
  }.freeze
  
  STATUS_NAMES = {
    0 => '已导入',
    1 => '注释中',
    2 => '待一级分析',
    3 => '一级分析中',
    4 => '待二级分析',
    5 => '二级分析中',
    6 => '待签发',
    7 => '已完成'
  }.freeze
  
  STATUS_COLORS = {
    0 => '#999999',    # 灰色
    1 => '#337ab7',    # 蓝色
    2 => '#f0ad4e',    # 黄色
    3 => '#ff8c00',    # 橙色
    4 => '#f0ad4e',    # 黄色
    5 => '#ff8c00',    # 橙色
    6 => '#9b59b6',    # 紫色
    7 => '#5cb85c'     # 绿色
  }.freeze
  
  # 关联
  has_many :ngs_sample_variants, foreign_key: :ngs_sample_id, dependent: :destroy
  has_many :ngs_variant_annotations, through: :ngs_sample_variants
  has_many :ngs_sample_reports, foreign_key: :ngs_sample_id, dependent: :destroy
  
  # 验证
  validates :sample_id, presence: true, uniqueness: true
  validates :patient_name, presence: true
  validates :cancer_type, presence: true
  validates :status, inclusion: { in: STATUS.values }
  
  # 状态方法
  def status_name
    STATUS_NAMES[status]
  end
  
  def status_color
    STATUS_COLORS[status]
  end
  
  def imported?
    status == STATUS[:imported]
  end
  
  def annotating?
    status == STATUS[:annotating]
  end
  
  def pending_level1?
    status == STATUS[:pending_level1]
  end
  
  def level1_processing?
    status == STATUS[:level1_processing]
  end
  
  def pending_level2?
    status == STATUS[:pending_level2]
  end
  
  def level2_processing?
    status == STATUS[:level2_processing]
  end
  
  def pending_sign?
    status == STATUS[:pending_sign]
  end
  
  def completed?
    status == STATUS[:completed]
  end
  
  # 状态流转方法
  def start_annotation!
    update!(status: STATUS[:annotating])
  end
  
  def finish_annotation!
    update!(status: STATUS[:pending_level1])
  end
  
  def start_level1!(user_id)
    update!(status: STATUS[:level1_processing], locked_by: user_id, locked_at: Time.current, submitter_id: user_id)
  end
  
  def finish_level1!
    update!(status: STATUS[:pending_level2], locked_by: nil, locked_at: nil)
  end
  
  def start_level2!(user_id)
    update!(status: STATUS[:level2_processing], locked_by: user_id, locked_at: Time.current, reviewer_id: user_id)
  end
  
  def reject_level2!(user_id, reason, back_to = STATUS[:pending_level1])
    update!(
      status: back_to,
      rejection_reason: reason,
      rejected_by: user_id,
      rejected_at: Time.current,
      locked_by: nil,
      locked_at: nil
    )
  end
  
  def finish_level2!
    update!(status: STATUS[:pending_sign], locked_by: nil, locked_at: nil)
  end
  
  def sign!(user_id)
    update!(status: STATUS[:completed], signer_id: user_id)
  end
  
  def locked?
    locked_by.present? && locked_at.present?
  end
  
  def locked_by?(user_id)
    locked_by == user_id
  end
  
  # 统计方法
  def snv_count
    ngs_sample_variants.where(variant_type: 'snv').count
  end
  
  def cnv_count
    ngs_sample_variants.where(variant_type: 'cnv').count
  end
  
  def fusion_count
    ngs_sample_variants.where(variant_type: 'fusion').count
  end
  
  def annotated_count
    ngs_sample_variants.where(annotation_status: 2).count
  end
  
  def need_evidence_count
    ngs_sample_variants.where(annotation_status: 3).count
  end
  
  # 变异数量汇总
  def variant_summary
    {
      snv: snv_count,
      cnv: cnv_count,
      fusion: fusion_count,
      total: ngs_sample_variants.count,
      annotated: annotated_count,
      need_evidence: need_evidence_count
    }
  end
end