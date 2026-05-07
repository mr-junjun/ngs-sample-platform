# NgsSampleImportService - 样本导入服务
# 从Excel文件导入样本信息和变异数据
require 'roo'

class NgsSampleImportService
  def initialize(file)
    @file = file
    @xlsx = Roo::Spreadsheet.open(file)
  end
  
  def import
    # 读取SampleInfo sheet
    sample_info = read_sample_info
    
    # 创建样本
    sample = NgsSample.create!(sample_info.merge(status: NgsSample::STATUS[:imported]))
    
    # 读取变异数据
    variants_count = 0
    
    # SNV
    if @xlsx.sheet('SNV')
      snvs = read_snvs(sample.sample_id)
      snvs.each do |snv_data|
        sample.ngs_sample_variants.create!(
          variant_type: 'snv',
          variant_data: snv_data,
          annotation_status: NgsSampleVariant::ANNOTATION_STATUS[:pending]
        )
        variants_count += 1
      end
    end
    
    # CNV
    if @xlsx.sheet('CNV')
      cnvs = read_cnvs(sample.sample_id)
      cnvs.each do |cnv_data|
        sample.ngs_sample_variants.create!(
          variant_type: 'cnv',
          variant_data: cnv_data,
          annotation_status: NgsSampleVariant::ANNOTATION_STATUS[:pending]
        )
        variants_count += 1
      end
    end
    
    # Fusion
    if @xlsx.sheet('Fusion')
      fusions = read_fusions(sample.sample_id)
      fusions.each do |fusion_data|
        sample.ngs_sample_variants.create!(
          variant_type: 'fusion',
          variant_data: fusion_data,
          annotation_status: NgsSampleVariant::ANNOTATION_STATUS[:pending]
        )
        variants_count += 1
      end
    end
    
    { success: true, sample_id: sample.sample_id, variants_count: variants_count }
  rescue => e
    { success: false, error: e.message }
  end
  
  private
  
  def read_sample_info
    sheet = @xlsx.sheet('SampleInfo')
    headers = sheet.row(1)
    
    row = sheet.row(2)
    
    {
      sample_id: row[headers.index('sample_id')],
      patient_name: row[headers.index('patient_name')],
      patient_id: row[headers.index('patient_id')],
      gender: row[headers.index('gender')],
      age: row[headers.index('age')],
      sample_type: row[headers.index('sample_type')],
      cancer_type: row[headers.index('cancer_type')],
      cancer_subtype: row[headers.index('cancer_subtype')],
      panel_name: row[headers.index('panel_name')],
      sequencing_date: row[headers.index('sequencing_date')],
      laboratory: row[headers.index('laboratory')]
    }
  end
  
  def read_snvs(sample_id)
    sheet = @xlsx.sheet('SNV')
    headers = sheet.row(1)
    
    snvs = []
    (2..sheet.last_row).each do |row_num|
      row = sheet.row(row_num)
      
      # 只导入该样本的SNV
      if row[headers.index('sample_id')] == sample_id
        snvs << {
          'gene' => row[headers.index('gene')],
          'transcript' => row[headers.index('transcript')],
          'hgvs_c' => row[headers.index('hgvs_c')],
          'hgvs_p' => row[headers.index('hgvs_p')],
          'chr' => row[headers.index('chr')],
          'pos' => row[headers.index('pos')],
          'ref' => row[headers.index('ref')],
          'alt' => row[headers.index('alt')],
          'vaf' => row[headers.index('vaf')],
          'depth' => row[headers.index('depth')],
          'variant_type' => row[headers.index('variant_type')]
        }
      end
    end
    
    snvs
  end
  
  def read_cnvs(sample_id)
    sheet = @xlsx.sheet('CNV')
    headers = sheet.row(1)
    
    cnvs = []
    (2..sheet.last_row).each do |row_num|
      row = sheet.row(row_num)
      
      if row[headers.index('sample_id')] == sample_id
        cnvs << {
          'gene' => row[headers.index('gene')],
          'cnv_type' => row[headers.index('cnv_type')],
          'copy_number' => row[headers.index('copy_number')],
          'cytoband' => row[headers.index('cytoband')]
        }
      end
    end
    
    cnvs
  end
  
  def read_fusions(sample_id)
    sheet = @xlsx.sheet('Fusion')
    headers = sheet.row(1)
    
    fusions = []
    (2..sheet.last_row).each do |row_num|
      row = sheet.row(row_num)
      
      if row[headers.index('sample_id')] == sample_id
        fusions << {
          'gene_5prime' => row[headers.index('gene_5prime')],
          'gene_3prime' => row[headers.index('gene_3prime')],
          'fusion_name' => row[headers.index('fusion_name')],
          'supporting_reads' => row[headers.index('supporting_reads')]
        }
      end
    end
    
    fusions
  end
end