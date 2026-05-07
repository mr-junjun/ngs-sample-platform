# NgsVariantAnnotation Model - 变异注释
# 存储在civic_local数据库
class NgsVariantAnnotation < LocalRecord
  self.table_name = 'ngs_variant_annotations'
  
  # 关联
  belongs_to :ngs_sample_variant, foreign_key: :ngs_sample_variant_id
  
  # 便捷方法
  def sample
    ngs_sample_variant.ngs_sample
  end
  
  def has_civic_evidence?
    civic_evidence_ids.present? && civic_evidence_ids.any?
  end
  
  def has_civic_assertion?
    civic_assertion_ids.present? && civic_assertion_ids.any?
  end
  
  def tier_i?
    tier == 'Tier I'
  end
  
  def tier_ii?
    tier == 'Tier II'
  end
  
  # 格式化证据来源
  def formatted_evidence_sources
    sources = []
    sources << "CIViC Gene ID: #{civic_gene_id}" if civic_gene_id
    sources << "CIViC Variant ID: #{civic_variant_id}" if civic_variant_id
    sources << "CIViC 证据数: #{civic_evidence_ids&.size || 0}" if has_civic_evidence?
    sources << "CIViC 断言数: #{civic_assertion_ids&.size || 0}" if has_civic_assertion?
    sources.join('; ')
  end
end
