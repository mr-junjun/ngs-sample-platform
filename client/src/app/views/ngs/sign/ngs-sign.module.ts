import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';

import { NgsSignComponent } from './ngs-sign.component';

const routes: Routes = [
  { path: ':id', component: NgsSignComponent }
];

@NgModule({
  declarations: [NgsSignComponent],
  imports: [
    CommonModule,
    RouterModule.forChild(routes)
  ]
})
export class NgsSignModule {}
