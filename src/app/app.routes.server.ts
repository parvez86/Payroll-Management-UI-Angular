import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  // Dynamic routes with parameters - disable prerendering
  {
    path: 'dashboard/employees/edit/:id',
    renderMode: RenderMode.Server
  },
  {
    path: 'dashboard/company/:id',
    renderMode: RenderMode.Server
  },
  {
    path: 'dashboard/employees',
    renderMode: RenderMode.Server
  },
  {
    path: 'dashboard',
    renderMode: RenderMode.Server
  },
  // Fallback: disable prerendering for all dynamic routes
  {
    path: '**',
    renderMode: RenderMode.Server
  }
];
