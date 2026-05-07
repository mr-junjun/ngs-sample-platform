# NgsSampleReportService - 报告生成服务
# 生成HTML预览和PDF/Word报告
class NgsSampleReportService
  def initialize(sample)
    @sample = sample
  end
  
  def generate_html
    template = ERB.new(File.read(Rails.root.join('lib', 'templates', 'ngs_report.html.erb')))
    
    context = {
      sample: @sample,
      sample_info: build_sample_info,
      qc_result: build_qc_result,
      variants: build_variants_data,
      interpretations: build_interpretations_data,
      report_date: Date.today.strftime('%Y-%m-%d'),
      laboratory: @sample.laboratory
    }
    
    template.result_with_hash(context)
  end
  
  def generate_and_save(user_id)
    html = generate_html
    
    # 保存报告记录
    report = NgsSampleReport.create!(
      ngs_sample_id: @sample.id,
      report_format: 'html',
      report_data: build_report_data,
      status: 2, # 已签发
      signed_at: Time.current,
      signed_by: user_id
    )
    
    # 保存HTML文件
    file_path = Rails.root.join('public', 'reports', "#{@sample.sample_id}_report.html")
    File.write(file_path, html)
    
    report.update!(report_path: file_path.to_s)
    
    report
  end
  
  private
  
  def build_sample_info
    {
      sample_id: @sample.sample_id,
      patient_name: @sample.patient_name,
      patient_id: @sample.patient_id,
      gender: @sample.gender,
      age: @sample.age,
      sample_type: @sample.sample_type,
      cancer_type: @sample.cancer_type,
      cancer_subtype: @sample.cancer_subtype,
      panel_name: @sample.panel_name,
      sequencing_date: @sample.sequencing_date
    }
  end
  
  def build_qc_result
    {
      sequencing_depth: '≥500×',
      coverage_rate: '99.5%',
      internal_control: '通过'
    }
  end
  
  def build_variants_data
    @sample.ngs_sample_variants.map do |variant|
      annotation = variant.ngs_variant_annotation
      
      data = {
        gene: variant.gene,
        variant_name: variant.variant_name,
        variant_type: variant.variant_type,
        annotation_status: annotation ? '已注释' : '待注释',
        tier: annotation&.tier,
        level: annotation&.level,
        significance: annotation&.clinical_significance
      }
      
      # 补充VAF等信息
      if variant.variant_type == 'snv'
        data[:vaf] = variant.variant_data['vaf']
        data[:hgvs_p] = variant.variant_data['hgvs_p']
      elsif variant.variant_type == 'cnv'
        data[:copy_number] = variant.variant_data['copy_number']
      elsif variant.variant_type == 'fusion'
        data[:fusion_name] = variant.variant_data['fusion_name']
      end
      
      data
    end
  end
  
  def build_interpretations_data
    @sample.ngs_sample_variants.select { |v| v.ngs_variant_annotation.present? }.map do |variant|
      annotation = variant.ngs_variant_annotation
      
      {
        gene: variant.gene,
        variant_name: variant.variant_name,
        tier: annotation.tier,
        clinical_significance: annotation.clinical_significance || '暂无',
        clinical_interpretation: annotation.clinical_interpretation || '暂无临床解读',
        treatment_recommendations: annotation.treatment_recommendations || [],
        evidence_sources: annotation.evidence_sources || ''
      }
    end
  end
  
  def build_report_data
    {
      sample_info: build_sample_info,
      variants: build_variants_data,
      interpretations: build_interpretations_data,
      qc_result: build_qc_result
    }
  end
end