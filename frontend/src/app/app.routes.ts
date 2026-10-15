import { Routes } from '@angular/router';
import { LegalNotice } from './legal-notice/legal-notice';
import { Dashboard } from './dashboard/dashboard';
import { PrivacyPolicy } from './privacy-policy/privacy-policy';

export const routes: Routes = [
    { path: '', redirectTo: '/logph', pathMatch: 'full' },
    { path: 'legal-notice', component: LegalNotice },
    { path: 'privacy-policy', component: PrivacyPolicy },
    { path: 'logph', component: Dashboard }
];
