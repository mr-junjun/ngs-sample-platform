# 添加NGS平台角色字段到users表
# 支持多角色：可同时是提交人、审核人、签发人
class AddNgsRolesToUsers < ActiveRecord::Migration[7.1]
  def change
    # NGS角色：提交人(submitter)、审核人(reviewer)、签发人(signer)
    # 使用integer数组存储多角色（位掩码）
    # submitter=1, reviewer=2, signer=4 - 可组合如 submitter+reviewer=3
    
    add_column :users, :ngs_roles, :integer, default: 0, null: false
    add_index :users, :ngs_roles
    
    # 添加password_digest字段（如果没有）
    unless column_exists?(:users, :password_digest)
      add_column :users, :password_digest, :string
    end
  end
end
