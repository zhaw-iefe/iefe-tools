import { Component } from '@angular/core';
import { AppModule } from '../app.module';
import { MatToolbar } from "@angular/material/toolbar";
import { MatIcon } from "@angular/material/icon";

@Component({
  selector: 'app-footer',
  imports: [AppModule, MatToolbar, MatIcon],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.css',
})
export class FooterComponent {
  currentYear = new Date().getFullYear();

}
