import { NgModule } from '@angular/core'
import { Routes, RouterModule, ExtraOptions } from '@angular/router'

export const routes: Routes = [
  // see layout-routing module for the rest of the routes
  {
    path: '',
    loadChildren: () =>
      import('@app/layout/layout.module').then((m) => m.LayoutModule),
  },
  // NGS样本分析平台
  {
    path: 'ngs',
    loadChildren: () =>
      import('@app/views/ngs/ngs.module').then((m) => m.NgsModule),
  },
]

export const routingConfiguration: ExtraOptions = {
  paramsInheritanceStrategy: 'always',
  anchorScrolling: 'enabled',
  scrollOffset: [0, 64],
  onSameUrlNavigation: 'reload',
  scrollPositionRestoration: 'enabled',
  // enableTracing: true
}

@NgModule({
  imports: [RouterModule.forRoot(routes, routingConfiguration)],
  exports: [RouterModule],
})
export class AppRoutingModule {}
