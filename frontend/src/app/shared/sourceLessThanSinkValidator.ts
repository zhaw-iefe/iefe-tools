import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const sourceLessThanSinkValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  
  var source: number = 0;
  var sink: number = 0;

    source = group.get('evapTempControl')?.value;
    sink = group.get('condTempControl')?.value;


  // If either is missing, don’t validate yet
  if (source == null || sink == null) {
    return null;
  }

  return source < sink ? null : { sourceLessThanSink: true };
};
