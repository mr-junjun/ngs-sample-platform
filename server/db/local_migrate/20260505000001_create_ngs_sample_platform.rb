# 样本NGS结果分析平台 - 数据库迁移
# 在CIViC的local_db中创建样本管理相关表
# 注意：users表在primary库中，不能跨库建外键，使用应用层关联

class CreateNgsSamplePlatform < ActiveRecord::Migration[7.1]
  def change
    # 样本状态枚举
    # 已导入(0) -> 注释中(1) -> 待一级分析(2) -> 一级分析中(3) 
    # -> 待二级分析(4) -> 二级分析中(5) -> 待签发(6) -> 已完成(7)
    
    create_table :ngs_samples, id: :serial do |t|
      # 基本信息
      t.string :sample_id, null: false, index: { unique: true }
      t.string :patient_name
      t.string :patient_id
      t.string :gender
      t.integer :age
      t.string :sample_type
      t.string :cancer_type
      t.string :cancer_subtype
      t.string :panel_name
      t.date :sequencing_date
      t.string :laboratory
      
      # 状态管理
      t.integer :status, default: 0, null: false
      t.index :status
      
      # 角色关联（应用层关联CIViC用户，不建外键因为users在primary库）
      t.integer :submitter_id, index: true
      t.integer :reviewer_id, index: true
      t.integer :signer_id, index: true
      
      # 锁定信息
      t.integer :locked_by
      t.datetime :locked_at
      
      # 驳回信息
      t.text :rejection_reason
      t.integer :rejected_by
      t.datetime :rejected_at
      
      # 审核批注
      t.text :review_notes
      
      t.timestamps
      t.index :created_at
    end
    
    # 样本变异表
    create_table :ngs_sample_variants, id: :serial do |t|
      t.integer :ngs_sample_id, null: false, index: true
      t.string :variant_type, null: false, index: true
      
      # 变异详情（JSON格式存储）
      t.json :variant_data, null: false
      
      # 注释状态: 0=待注释, 1=注释中, 2=已注释, 3=需补证
      t.integer :annotation_status, default: 0, index: true
      t.string :annotation_notes
      
      # 关联CIViC数据
      t.integer :civic_gene_id
      t.integer :civic_variant_id
      t.integer :civic_mp_id
      
      t.timestamps
      t.index [:ngs_sample_id, :variant_type]
    end
    
    # 变异注释表
    create_table :ngs_variant_annotations, id: :serial do |t|
      t.integer :ngs_sample_variant_id, null: false, index: true
      
      # CIViC匹配结果
      t.integer :civic_gene_id, index: true
      t.integer :civic_variant_id, index: true
      t.integer :civic_mp_id
      
      # 证据列表
      t.json :civic_evidence_ids
      t.json :civic_assertion_ids
      
      # 分级结果
      t.string :tier, index: true
      t.string :level
      t.string :clinical_significance
      t.string :direction
      
      # 临床解读
      t.text :clinical_interpretation
      t.json :treatment_recommendations
      t.text :evidence_sources
      
      # 是否为本次新增的知识库数据
      t.boolean :is_new_evidence, default: false
      
      t.timestamps
    end
    
    # 报告表
    create_table :ngs_sample_reports, id: :serial do |t|
      t.integer :ngs_sample_id, null: false, index: true
      t.string :report_format
      t.string :report_path
      t.json :report_data
      t.integer :status, default: 0, index: true
      t.datetime :signed_at
      t.integer :signed_by
      
      t.timestamps
    end
    
    # 只在同一数据库内建立外键
    add_foreign_key :ngs_sample_variants, :ngs_samples, column: :ngs_sample_id
    add_foreign_key :ngs_variant_annotations, :ngs_sample_variants, column: :ngs_sample_variant_id
    add_foreign_key :ngs_sample_reports, :ngs_samples, column: :ngs_sample_id
  end
end
