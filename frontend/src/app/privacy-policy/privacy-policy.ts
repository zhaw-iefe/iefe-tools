import { Component } from '@angular/core';
import { MatCard } from "@angular/material/card";

import { MatDividerModule } from '@angular/material/divider';

@Component({
  selector: 'app-privacy-policy',
  imports: [MatCard, MatDividerModule],
  templateUrl: './privacy-policy.html',
  styleUrl: './privacy-policy.css',
})
export class PrivacyPolicy {

}
