import { Component, inject, signal, ViewChild } from '@angular/core';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { FooterComponent } from './footer-component/footer.component';
import { MatSidenavContainer, MatSidenav, MatSidenavContent } from "@angular/material/sidenav";
import { NavigationEnd, RouterLink, RouterOutlet, Router } from "@angular/router";
import { filter } from 'rxjs/operators';
import { MatNavList, MatListItem } from "@angular/material/list";
import { DashboardModule } from "./dashboard/dashboard.module";


@Component({
  selector: 'app-root',
  imports: [MatToolbarModule, MatTooltipModule,
    MatButtonModule, MatIconModule, FooterComponent, MatSidenavContainer, MatSidenav, MatSidenavContent,
    RouterOutlet, RouterLink, MatNavList, MatListItem, DashboardModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {

  private router = inject(Router);
  protected selectedItemName = '';

  @ViewChild('sidenav') sidenav!: MatSidenav;

  constructor() {
    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => {
        this.updateSelectedItem();
      });
  }

  menuItems = [
    { name: 'log p, h', route: '/logph', icon: 'dashboard' },
    { name: 'legal notice', route: '/legal-notice', icon: 'book'},
    { name: 'privacy policy', route: '/privacy-policy', icon: 'lock'}
  ]

  toggleSidenav() {
    this.sidenav.toggle();
  }

  private updateSelectedItem() {
    const currentUrl = this.router.url.split('?')[0];
    const item = this.menuItems.find(m =>
      currentUrl === m.route || currentUrl.startsWith(m.route + '/')
    );

    this.selectedItemName = "IEFE Tools - " + item?.name;
  }

}
