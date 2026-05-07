import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';

import { NgsLevel2Component } from './ngs-level2.component';

const routes: Routes = [
  { path: ':id', component: NgsLevel2Component }
];

@NgModule({
  declarations: [NgsLevel2Component],
  imports: [
    CommonModule,
    RouterModule.forChild(routes)
  ]
})
export class NgsLevel2Module {}