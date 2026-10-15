import { NgModule } from '@angular/core';
import { AppModule } from '../app.module';
import {FormsModule, ReactiveFormsModule} from '@angular/forms';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatSelectModule} from '@angular/material/select';
import { MatSliderModule } from '@angular/material/slider';
import { CommonModule } from '@angular/common';
import { MatInputModule } from '@angular/material/input';
import {MatRadioModule} from '@angular/material/radio';
import {MatCheckboxModule} from '@angular/material/checkbox';
import {MatIconModule} from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import {MatButtonModule} from '@angular/material/button';


@NgModule({
  exports: [
    AppModule,
    FormsModule,
    MatFormFieldModule,
    MatSelectModule,
    ReactiveFormsModule,
    MatInputModule, 
    MatSliderModule, 
    CommonModule,
    MatRadioModule,
    MatCheckboxModule,
    MatIconModule, 
    MatTooltipModule,
    MatButtonModule
  ]
})
export class FormComponentModule {}