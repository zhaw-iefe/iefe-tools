import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const sourceLessThanSinkValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  
  let source = 0;
  let sink = 0;

    source = group.get('evapTempControl')?.value;
    sink = group.get('condTempControl')?.value;


  // If either is missing, don’t validate yet
  if (source == null || sink == null) {
    return null;
  }

  return source < sink ? null : { sourceLessThanSink: true };
};