# NgsSampleAnnotationService - 自动注释服务
# 匹配CIViC数据库进行变异注释
class NgsSampleAnnotationService
  # CIViC significance枚举映射（索引→文本）
  SIGNIFICANCE_MAP = Constants::SIGNIFICANCES.each_with_index.to_h { |s, i| [i, s] }.freeze

  # CIViC evidence_type枚举映射
  EVIDENCE_TYPE_MAP = Constants::EVIDENCE_TYPES.each_with_index.to_h { |t, i| [i, t.to_s] }.freeze

  # CNV类型→CIViC变异名称映射
  CNV_VARIANT_NAMES = {
    'Amplification' => ['Amplification', 'Overexpression', 'Gain'],
    'Deletion' => ['Deletion', 'Loss', 'Underexpression']
  }.freeze

  def initialize(sample)
    @sample = sample
  end
  
  def annotate
    @sample.start_annotation!
    
    results = {
      annotated: 0,
      need_evidence: 0,
      errors: []
    }
    
    @sample.ngs_sample_variants.each do |variant|
      begin
        result = annotate_variant(variant)
        
        if result[:found]
          results[:annotated] += 1
        else
          results[:need_evidence] += 1
        end
      rescue => e
        results[:errors] << { variant_id: variant.id, error: e.message }
      end
    end
    
    @sample.finish_annotation!
    
    results
  end
  
  private
  
  def annotate_variant(variant)
    variant.start_annotation!
    
    case variant.variant_type
    when 'snv'
      annotate_snv(variant)
    when 'cnv'
      annotate_cnv(variant)
    when 'fusion'
      annotate_fusion(variant)
    end
  end
  
  def annotate_snv(variant)
    gene_name = variant.variant_data['gene']
    hgvs_p = variant.variant_data['hgvs_p']
    
    # 提取氨基酸改变
    aa_change = extract_aa_change(hgvs_p)
    
    # 1. 查询基因
    gene_result = query_primary("SELECT id, name FROM features WHERE feature_instance_type = $1 AND name = $2 LIMIT 1", ['Features::Gene', gene_name])
    
    unless gene_result&.any?
      variant.need_evidence!("缺失基因: #{gene_name}")
      return { found: false, reason: '基因不存在' }
    end
    
    gene_id = gene_result.first['id']
    
    # 2. 查询变异
    variant_result = query_primary("SELECT id, name, single_variant_molecular_profile_id FROM variants WHERE feature_id = $1 AND name ILIKE $2 AND deprecated = false LIMIT 1", [gene_id, "%#{aa_change}%"])
    
    unless variant_result&.any?
      variant.update!(
        civic_gene_id: gene_id,
        annotation_status: NgsSampleVariant::ANNOTATION_STATUS[:need_evidence],
        annotation_notes: "基因已找到，缺失变异: #{gene_name} #{aa_change}"
      )
      return { found: false, reason: '变异不存在' }
    end
    
    civic_variant_id = variant_result.first['id']
    mp_id = variant_result.first['single_variant_molecular_profile_id']
    
    # 如果single_variant_molecular_profile_id为空，通过MP名称查询
    unless mp_id
      mp_name = "#{gene_name} #{aa_change}"
      mp_result = query_primary("SELECT mp.id, mp.name FROM molecular_profiles mp WHERE mp.name = $1 LIMIT 1", [mp_name])
      mp_id = mp_result&.first&.[]('id')
      Rails.logger.info "Found MP by name: #{mp_name} => #{mp_id}"
    end
    
    # 3. 查询证据
    evidence_result = []
    if mp_id
      evidence_result = query_primary("SELECT id, evidence_type, evidence_level, evidence_direction, significance, description FROM evidence_items WHERE molecular_profile_id = $1 AND status = 'accepted' ORDER BY evidence_level", [mp_id]) || []
      Rails.logger.info "Evidence for MP #{mp_id}: #{evidence_result&.size || 0} items"
    end
    
    # 4. 查询断言
    assertion_result = []
    if mp_id
      assertion_result = query_primary("SELECT id, summary, significance, amp_level FROM assertions a JOIN assertions_molecular_profiles amp ON a.id = amp.assertion_id WHERE amp.molecular_profile_id = $1 AND a.status = 'accepted'", [mp_id]) || []
    end
    
    # 5. 提取分级
    tier, level, significance = extract_tier_and_level(evidence_result, assertion_result)
    
    # 6. 创建注释记录
    NgsVariantAnnotation.create!(
      ngs_sample_variant_id: variant.id,
      civic_gene_id: gene_id,
      civic_variant_id: civic_variant_id,
      civic_mp_id: mp_id,
      civic_evidence_ids: evidence_result&.map { |e| e['id'] } || [],
      civic_assertion_ids: assertion_result&.map { |a| a['id'] } || [],
      tier: tier,
      level: level,
      clinical_significance: significance,
      clinical_interpretation: build_interpretation_text(evidence_result, assertion_result),
      treatment_recommendations: [],
      evidence_sources: "CIViC Gene ID: #{gene_id}; CIViC Variant ID: #{civic_variant_id}; 证据数: #{evidence_result&.size || 0}"
    )
    
    variant.finish_annotation!
    
    { found: true, tier: tier }
  end
  
  def annotate_cnv(variant)
    gene_name = variant.variant_data['gene']
    cnv_type = variant.variant_data['cnv_type']

    # 1. 查询基因
    gene_result = query_primary("SELECT id, name FROM features WHERE feature_instance_type = $1 AND name = $2 LIMIT 1", ['Features::Gene', gene_name])

    unless gene_result&.any?
      variant.need_evidence!("缺失基因: #{gene_name}")
      return { found: false, reason: '基因不存在' }
    end

    gene_id = gene_result.first['id']

    # 2. 根据CNV类型匹配CIViC变异名称
    variant_names = CNV_VARIANT_NAMES[cnv_type] || [cnv_type]
    civic_variant = nil

    variant_names.each do |vname|
      result = query_primary(
        "SELECT id, name, single_variant_molecular_profile_id FROM variants WHERE feature_id = $1 AND name = $2 AND deprecated = false LIMIT 1",
        [gene_id, vname]
      )
      if result&.any?
        civic_variant = result.first
        break
      end
    end

    unless civic_variant
      variant.update!(
        civic_gene_id: gene_id,
        annotation_status: NgsSampleVariant::ANNOTATION_STATUS[:need_evidence],
        annotation_notes: "基因已找到，缺失CNV变异: #{gene_name} #{cnv_type}（已尝试: #{variant_names.join(', ')}）"
      )
      return { found: false, reason: 'CNV变异不存在' }
    end

    civic_variant_id = civic_variant['id']
    mp_id = civic_variant['single_variant_molecular_profile_id']

    # 如果single_variant_molecular_profile_id为空，通过MP名称查询
    unless mp_id
      mp_name = "#{gene_name} #{civic_variant['name']}"
      mp_result = query_primary("SELECT mp.id, mp.name FROM molecular_profiles mp WHERE mp.name = $1 LIMIT 1", [mp_name])
      mp_id = mp_result&.first&.[]('id')
      Rails.logger.info "CNV MP by name: #{mp_name} => #{mp_id}"
    end

    # 3. 查询证据
    evidence_result = []
    if mp_id
      evidence_result = query_primary(
        "SELECT id, evidence_type, evidence_level, evidence_direction, significance, description FROM evidence_items WHERE molecular_profile_id = $1 AND status = 'accepted' ORDER BY evidence_level",
        [mp_id]
      ) || []
      Rails.logger.info "CNV Evidence for MP #{mp_id}: #{evidence_result&.size || 0} items"
    end

    # 4. 查询断言
    assertion_result = []
    if mp_id
      assertion_result = query_primary(
        "SELECT id, summary, significance, amp_level FROM assertions a JOIN assertions_molecular_profiles amp ON a.id = amp.assertion_id WHERE amp.molecular_profile_id = $1 AND a.status = 'accepted'",
        [mp_id]
      ) || []
    end

    if evidence_result.empty? && assertion_result.empty?
      variant.update!(
        civic_gene_id: gene_id,
        civic_variant_id: civic_variant_id,
        annotation_status: NgsSampleVariant::ANNOTATION_STATUS[:need_evidence],
        annotation_notes: "CNV变异已匹配(#{civic_variant['name']})，但无accepted证据"
      )
      return { found: false, reason: 'CNV无证据' }
    end

    # 5. 提取分级
    tier, level, significance = extract_tier_and_level(evidence_result, assertion_result)

    # 6. 创建注释记录
    NgsVariantAnnotation.create!(
      ngs_sample_variant_id: variant.id,
      civic_gene_id: gene_id,
      civic_variant_id: civic_variant_id,
      civic_mp_id: mp_id,
      civic_evidence_ids: evidence_result.map { |e| e['id'] },
      civic_assertion_ids: assertion_result.map { |a| a['id'] },
      tier: tier,
      level: level,
      clinical_significance: significance,
      clinical_interpretation: build_interpretation_text(evidence_result, assertion_result),
      treatment_recommendations: [],
      evidence_sources: "CIViC Gene ID: #{gene_id}; CIViC Variant ID: #{civic_variant_id}; 证据数: #{evidence_result.size}"
    )

    variant.finish_annotation!

    { found: true, tier: tier }
  end
  
  def annotate_fusion(variant)
    gene_5prime = variant.variant_data['gene_5prime']
    gene_3prime = variant.variant_data['gene_3prime']
    
    gene1_result = query_primary("SELECT id FROM features WHERE feature_instance_type = $1 AND name = $2 LIMIT 1", ['Features::Gene', gene_5prime])
    gene2_result = query_primary("SELECT id FROM features WHERE feature_instance_type = $1 AND name = $2 LIMIT 1", ['Features::Gene', gene_3prime])
    
    unless gene1_result&.any? && gene2_result&.any?
      variant.need_evidence!("缺失融合基因: #{gene_5prime}-#{gene_3prime}")
      return { found: false, reason: '基因不存在' }
    end
    
    variant.update!(
      civic_gene_id: gene1_result.first['id'],
      annotation_status: NgsSampleVariant::ANNOTATION_STATUS[:need_evidence],
      annotation_notes: "融合变异，需要在CIViC中补充融合证据"
    )
    
    { found: false, reason: 'Fusion需要补证' }
  end
  
  def extract_aa_change(hgvs_p)
    return nil unless hgvs_p
    
    # 氨基酸三字母到单字母映射
    aa_map = {
      'Ala' => 'A', 'Arg' => 'R', 'Asn' => 'N', 'Asp' => 'D', 'Cys' => 'C',
      'Gln' => 'Q', 'Glu' => 'E', 'Gly' => 'G', 'His' => 'H', 'Ile' => 'I',
      'Leu' => 'L', 'Lys' => 'K', 'Met' => 'M', 'Phe' => 'F', 'Pro' => 'P',
      'Ser' => 'S', 'Thr' => 'T', 'Trp' => 'W', 'Tyr' => 'Y', 'Val' => 'V'
    }
    
    # p.Leu858Arg -> L858R
    match = hgvs_p.match(/p\.([A-Z][a-z]{2})(\d+)([A-Z][a-z]{2})/)
    if match
      ref_aa = aa_map[match[1]] || match[1][0]
      pos = match[2]
      alt_aa = aa_map[match[3]] || match[3][0]
      return "#{ref_aa}#{pos}#{alt_aa}"
    end
    
    # 如果不匹配，尝试简单移除p.前缀
    hgvs_p.gsub('p.', '')
  end
  
  def extract_tier_and_level(evidence_result, assertion_result)
    return ['Tier III', nil, nil] if (!evidence_result || evidence_result.empty?) && (!assertion_result || assertion_result.empty?)
    
    # CIViC evidence_level枚举: 0=A, 1=B, 2=C, 3=D, 4=E
    level_map = { 0 => 'A', 1 => 'B', 2 => 'C', 3 => 'D', 4 => 'E' }
    
    if assertion_result&.any?
      assertion = assertion_result.first
      tier = assertion['amp_level'] || 'Tier III'
      significance = map_significance(assertion['significance'])
      return [tier, nil, significance]
    end
    
    if evidence_result&.any?
      # 按evidence_level排序（0是A级，最高）；同级中优先取有significance值的证据
      sorted = evidence_result.sort_by { |e| [e['evidence_level'] || 4, e['significance'].nil? ? 1 : 0] }
      best_evidence = sorted.first
      level_num = best_evidence['evidence_level']
      level = level_map[level_num]
      significance = map_significance(best_evidence['significance'])
      evidence_type = map_evidence_type(best_evidence['evidence_type'])
      
      # 如果最佳证据的significance为nil（Prognostic/Diagnostic等），使用证据类型
      if significance.nil?
        significance = evidence_type
      end
      
      # 如果仍为nil，降级查找有significance的同级证据
      if significance.nil? || significance == evidence_type
        sorted.each do |e|
          next if e['significance'].nil?
          if e['evidence_level'] == level_num
            secondary_sig = map_significance(e['significance'])
            if secondary_sig
              significance = "#{evidence_type} / #{secondary_sig}"
              break
            end
          end
        end
      end
      
      # 根据证据等级推断Tier
      tier = case level_num
             when 0 then 'Tier I'   # A级
             when 1 then 'Tier II'  # B级
             else 'Tier III'
             end
      
      return [tier, level, significance]
    end
    
    ['Tier III', nil, nil]
  end
  
  # 将CIViC significance整数枚举映射为可读文本
  def map_significance(significance_value)
    return nil if significance_value.nil?
    SIGNIFICANCE_MAP[significance_value] || significance_value.to_s
  end

  # 将CIViC evidence_type整数枚举映射为可读文本
  def map_evidence_type(evidence_type_value)
    return nil if evidence_type_value.nil?
    EVIDENCE_TYPE_MAP[evidence_type_value] || evidence_type_value.to_s
  end

  def build_interpretation_text(evidence_result, assertion_result)
    texts = []
    
    assertion_result&.each { |a| texts << "断言: #{a['summary']}" }
    evidence_result&.first(3)&.each { |e| texts << "证据: #{e['description']&.truncate(200)}" if e['description'] }
    
    texts.empty? ? '暂无临床解读' : texts.join("\n")
  end
  
  # 查询primary数据库
  def query_primary(sql, params)
    conn = ActiveRecord::Base.connection_pool.checkout
    result = conn.raw_connection.exec_params(sql, params)
    ActiveRecord::Base.connection_pool.checkin(conn)
    result&.to_a&.presence
  rescue => e
    Rails.logger.error "Query error: #{e.message}"
    nil
  end
end
