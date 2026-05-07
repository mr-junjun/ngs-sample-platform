import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { NgsLoginComponent } from './login/ngs-login.component';
import { NgsSamplesComponent } from './samples/ngs-samples.component';
import { NgsLevel1Component } from './level1/ngs-level1.component';
import { NgsLevel2Component } from './level2/ngs-level2.component';
import { NgsSignComponent } from './sign/ngs-sign.component';

const routes: Routes = [
  {
    path: '',
    component: NgsLoginComponent
  },
  {
    path: 'samples',
    component: NgsSamplesComponent
  },
  {
    path: 'level1/:id',
    component: NgsLevel1Component
  },
  {
    path: 'level2/:id',
    component: NgsLevel2Component
  },
  {
    path: 'sign/:id',
    component: NgsSignComponent
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class NgsRoutingModule {}
