import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

// 组件（路由需要）
import { NgsLoginComponent } from './login/ngs-login.component';
import { NgsSamplesComponent } from './samples/ngs-samples.component';
import { NgsLevel1Component } from './level1/ngs-level1.component';
import { NgsLevel2Component } from './level2/ngs-level2.component';
import { NgsSignComponent } from './sign/ngs-sign.component';

// 路由
import { NgsRoutingModule } from './ngs-routing.module';

// ng-zorro-antd模块（共享）
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzPopconfirmModule } from 'ng-zorro-antd/popconfirm';
import { NzDividerModule } from 'ng-zorro-antd/divider';
import { NzDescriptionsModule } from 'ng-zorro-antd/descriptions';
import { NzTabsModule } from 'ng-zorro-antd/tabs';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzUploadModule } from 'ng-zorro-antd/upload';
import { NzBadgeModule } from 'ng-zorro-antd/badge';
import { NzInputNumberModule } from 'ng-zorro-antd/input-number';
import { NzEmptyModule } from 'ng-zorro-antd/empty';
import { FormsModule } from '@angular/forms';

@NgModule({
  declarations: [
    NgsLoginComponent,
    NgsSamplesComponent,
    NgsLevel1Component,
    NgsLevel2Component,
    NgsSignComponent
  ],
  imports: [
    CommonModule,
    FormsModule,
    NgsRoutingModule,
    // ng-zorro-antd
    NzSpinModule,
    NzPopconfirmModule,
    NzDividerModule,
    NzDescriptionsModule,
    NzTabsModule,
    NzAlertModule,
    NzUploadModule,
    NzBadgeModule,
    NzInputNumberModule,
    NzEmptyModule
  ]
})
export class NgsModule {}
