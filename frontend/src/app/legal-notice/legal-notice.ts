import { Component } from '@angular/core';
import { MatCard } from "@angular/material/card";

import { MatDividerModule } from '@angular/material/divider';

@Component({
  selector: 'app-legal-notice',
  imports: [MatCard, MatDividerModule],
  templateUrl: './legal-notice.html',
  styleUrl: './legal-notice.css',
})
export class LegalNotice {
  
}
