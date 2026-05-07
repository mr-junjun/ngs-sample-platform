# NgsSampleReport Model - 报告记录
# 存储在civic_local数据库
class NgsSampleReport < LocalRecord
  self.table_name = 'ngs_sample_reports'
  
  belongs_to :ngs_sample, foreign_key: :ngs_sample_id
  
  validates :ngs_sample_id, presence: true
end
