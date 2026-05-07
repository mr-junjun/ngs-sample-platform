import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Routes } from '@angular/router';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzSpinModule } from 'ng-zorro-antd/spin';

import { NgsLoginComponent } from './ngs-login.component';

const routes: Routes = [
  { path: '', component: NgsLoginComponent }
];

@NgModule({
  declarations: [NgsLoginComponent],
  imports: [
    CommonModule,
    FormsModule,
    RouterModule.forChild(routes),
    NzButtonModule,
    NzInputModule,
    NzFormModule,
    NzCardModule,
    NzIconModule,
    NzAlertModule,
    NzSpinModule
  ]
})
export class NgsLoginModule {}