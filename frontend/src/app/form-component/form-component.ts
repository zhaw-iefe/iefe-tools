import { Component, inject, OnInit, Output, EventEmitter, AfterViewInit } from '@angular/core';
import { Refrigerant } from '../models/refrigerant.model';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { RefrigerantService } from '../services/refrigerant.service';
import { FormComponentModule } from './form-component.module';
import { sourceLessThanSinkValidator } from '../shared/sourceLessThanSinkValidator'
import { isNumberValidator } from '../shared/isNumberValidator';
import { HeatTransferModel } from '../models/heat.transfer.model';

@Component({
    selector: 'app-form-component',
    imports: [FormComponentModule],
    templateUrl: './form-component.html',
    styleUrl: './form-component.css'
})
export class FormComponent implements OnInit, AfterViewInit {
    private fb = inject(FormBuilder);


    // ----------------- Start Outputs of FormComponent to inform dashboard of changes ------------------------
    @Output() refrigerantSelected = new EventEmitter<Refrigerant>();
    @Output() ambTemp = new EventEmitter<HeatTransferModel>();
    @Output() evapTemp = new EventEmitter<number>();
    @Output() condTemp = new EventEmitter<number>();
    @Output() superheat = new EventEmitter<HeatTransferModel>();
    @Output() subcool = new EventEmitter<HeatTransferModel>();
    @Output() compressorEfficiency = new EventEmitter<number>();
    @Output() engineEfficiency = new EventEmitter<number>();
    @Output() power = new EventEmitter<number>();
    @Output() powerType = new EventEmitter<string>();
    @Output() ambAirUsed = new EventEmitter<HeatTransferModel>();
    @Output() ambAirUsage = new EventEmitter<HeatTransferModel>();
    @Output() validationError = new EventEmitter<boolean>(); // used to remove refrigeration circuit, when gugus is entered in the form

    // ----------------- End Outputs of FormComponent to inform dashboard of changes ------------------------

    // ----------------- Start Definition of Default Values for FormComponent ------------------------
    form: FormGroup;
    refrigerants: Refrigerant[] = [];
    refrigeration_service = inject(RefrigerantService);
    ambientAirUsed = false;
    ambientAirPreviousUsage = 'Sink';
    selected = 1;

    private ambValue = 23;
    minAmbT = -20;
    maxAmbT = 40;

    private evapValue = 7;
    minEvapT = -30;
    maxEvapT = 40;

    private condValue = 35;
    minCondT = -20;
    maxCondT = 63;

    private superheatValue = 3;
    minSuperheat = 0;
    maxSuperheat = 15;

    private subcoolValue = 3;
    minSubcool = 0;
    maxSubcool = 15;

    private compressorEffValue = 0.7;
    minCompressEff = 0.1;
    maxCompressEff = 1;

    private powerValue = 10;
    minPower = 0.1;

    private engineEffValue = 0.9;
    minEngineEff = 0.1;
    maxEngineEff = 1;

    private powerTypeValue = 'Q0';

    airHeatTransferDegree = 8; // 8 K temperature difference between refrigerant and air

    // ----------------- End Definition of Default Values for FormComponent ------------------------

    // assign the Form Controls to the form and add the validator, below setup form reactivity with .valueChanges
    constructor() {
        this.form = this.fb.group({
            ambAirUsedControl: this.ambAirUsedControl,
            SourceSinkControl: this.ambAirUsageControl,
            ambTempControl: this.ambTempControl,
            evapTempControl: this.evapTempControl,
            condTempControl: this.condTempControl,
            superheatControl: this.superheatControl,
            subcoolControl: this.subcoolControl,
            compressorEffControl: this.compressorEffControl,
            powerControl: this.powerControl,
            powerTypeControl: this.powerTypeControl,
            engineEffControl: this.engineEffControl
        },
            { validators: sourceLessThanSinkValidator }
        );

        // ----------------- Start Form Reactivity with value changes for controls ------------------------
        this.ambAirUsedControl.valueChanges.subscribe((ambAirUsed) => {
            if (ambAirUsed != undefined) {
                this.ambientAirUsed = ambAirUsed;
                if (ambAirUsed) {
                    this.ambAirUsageControl.enable(); //enable radio buttons Source/Sink
                    this.applyHeatTransferDegree();
                } else { // amb air not used
                    this.ambTempControl.disable();
                    this.ambAirUsageControl.disable();
                    this.evapTempControl.enable();
                    this.condTempControl.enable();
                }
                const changedeParams: HeatTransferModel = {
                    ambAirUsed: ambAirUsed,
                    ambAirUsage: this.ambientAirPreviousUsage,
                    ambTemp: this.ambTempControl.value!,
                    evapTemp: this.evapTempControl.value!,
                    condTemp: this.condTempControl.value!,
                    superheat: this.superheatControl.value!,
                    subcool: this.subcoolControl.value!
                };
                this.ambAirUsed.emit(changedeParams);
            }
        });


        this.ambAirUsageControl.valueChanges.subscribe((ambAirUsage) => {
            if (this.ambAirUsedControl.value && ambAirUsage !== null) {

                // used to enable / disable form inputs
                if (ambAirUsage == 'Source') {
                    this.condTempControl.enable();
                    this.ambTempControl.enable();
                    this.evapTempControl.disable();
                }
                if (ambAirUsage == 'Sink') {
                    this.condTempControl.disable();
                    this.evapTempControl.enable();
                    this.ambTempControl.enable();
                }

                // Update only the ambient temperature limits.
                // min/max evap and cond are NOT modified.
                this.updateAmbientTemperatureValidators();

                this.applyHeatTransferDegree();


                // check if usage really was changed
                if (this.ambientAirPreviousUsage != ambAirUsage) {
                    this.ambientAirPreviousUsage = ambAirUsage

                    const changedeParams: HeatTransferModel = {
                        ambAirUsed: this.ambientAirUsed,
                        ambAirUsage: this.ambientAirPreviousUsage,
                        ambTemp: this.ambTempControl.value!,
                        evapTemp: this.evapTempControl.value!,
                        condTemp: this.condTempControl.value!,
                        superheat: this.superheatControl.value!,
                        subcool: this.subcoolControl.value!
                    };
                    // emit changed params with heat transfer degree
                    this.ambAirUsage.emit(changedeParams);
                }
            }
        });

        this.ambTempControl.valueChanges.subscribe((ambT) => {
            if (ambT !== null && ambT !== undefined && ambT >= this.minAmbT && ambT <= this.maxAmbT) {
                this.ambValue = ambT;
                this.applyHeatTransferDegree();

                const changedeParams: HeatTransferModel = {
                    ambAirUsed: this.ambientAirUsed,
                    ambAirUsage: this.ambientAirPreviousUsage,
                    ambTemp: ambT,
                    evapTemp: this.evapTempControl.value!,
                    condTemp: this.condTempControl.value!,
                    superheat: this.superheatControl.value!,
                    subcool: this.subcoolControl.value!
                };

                this.ambTemp.emit(changedeParams);
            }
        });

        this.evapTempControl.valueChanges.subscribe((evapT) => {
            if (evapT !== null && evapT !== undefined && evapT >= this.minEvapT && evapT <= this.maxEvapT) {
                this.evapValue = evapT;
            }
        });

        this.condTempControl.valueChanges.subscribe((condT) => {
            if (condT !== null && condT !== undefined && condT >= this.minCondT && condT <= this.maxCondT) {
                this.condValue = condT;
            }
        });

        this.superheatControl.valueChanges.subscribe((superheat) => {
            if (superheat !== null && superheat !== undefined && superheat >= this.minSuperheat && superheat <= this.maxSuperheat) {
                this.superheatValue = superheat;
                if (this.ambAirUsedControl.value) {
                    // bind to ref circuit since the evap temp = ambT - superheat - grädigkeit
                    this.applyHeatTransferDegree();
                    this.evapTempControl.updateValueAndValidity({
                        emitEvent: false
                    });
                }

                const changedeParams: HeatTransferModel = {
                    ambAirUsed: this.ambientAirUsed,
                    ambAirUsage: this.ambientAirPreviousUsage,
                    ambTemp: this.ambTempControl.value!,
                    evapTemp: this.evapTempControl.value!,
                    condTemp: this.condTempControl.value!,
                    superheat: superheat,
                    subcool: this.subcoolControl.value!
                };

                this.superheat.emit(changedeParams);
            }
        });

        this.subcoolControl.valueChanges.subscribe((subcool) => {
            if (subcool !== null && subcool !== undefined && subcool >= this.minSubcool && subcool <= this.maxSubcool) {
                this.subcoolValue = subcool;

                if (this.ambAirUsedControl.value) {
                    // bind to ref circuit to subcool, since cond temp = ambT + subcool + grädigkeit 
                    this.applyHeatTransferDegree();
                    this.condTempControl.updateValueAndValidity({
                        emitEvent: false
                    });
                }

                const changedeParams: HeatTransferModel = {
                    ambAirUsed: this.ambientAirUsed,
                    ambAirUsage: this.ambientAirPreviousUsage,
                    ambTemp: this.ambTempControl.value!,
                    evapTemp: this.evapTempControl.value!,
                    condTemp: this.condTempControl.value!,
                    superheat: this.superheatControl.value!,
                    subcool: subcool
                };

                this.subcool.emit(changedeParams);
            }
        });

        this.compressorEffControl.valueChanges.subscribe((efficiency) => {
            if (efficiency !== null && efficiency !== undefined && efficiency >= this.minCompressEff && efficiency <= this.maxCompressEff) {
                this.compressorEffValue = efficiency;
                this.compressorEfficiency.emit(efficiency);
            }
        });

        this.powerControl.valueChanges.subscribe((power) => {
            if (power !== null && power !== undefined && power >= this.minPower) {
                this.powerValue = power;
                this.power.emit(power);
            }
        });

        this.powerTypeControl.valueChanges.subscribe((type) => {
            if (type !== null) {
                this.powerType.emit(type);
            }
        });

        this.engineEffControl.valueChanges.subscribe((engineEff) => {
            if (engineEff !== null && engineEff !== undefined && engineEff >= this.minEngineEff && engineEff <= this.maxEngineEff) {
                this.engineEffValue = engineEff;
                this.engineEfficiency.emit(engineEff);
            }
        })
    }

    // ----------------- End Form Reactivity with value changes for controls ------------------------


    // ----------------- Start Definition of Form Controls ------------------------

    ambAirUsedControl = new FormControl(false); //default value
    ambAirUsageControl = new FormControl('Sink'); //default value


    ambTempControl = new FormControl(this.ambValue, [
        Validators.required,
        Validators.min(this.minAmbT), // change min to minimum shown temp on the diagram for the chosen refrigerant
        Validators.max(this.maxAmbT) // change max to maximum shown temp on the diagram for the chosen refrigerant
    ]);

    evapTempControl = new FormControl(this.evapValue, [
        Validators.required,
        Validators.min(this.minEvapT),
        Validators.max(this.maxEvapT)
    ]);

    condTempControl = new FormControl(this.condValue, [
        Validators.required,
        Validators.min(this.minCondT),
        Validators.max(this.maxCondT)
    ]);

    superheatControl = new FormControl(this.superheatValue, [
        Validators.min(this.minSuperheat),
        Validators.max(this.maxSuperheat)
    ]);

    subcoolControl = new FormControl(this.subcoolValue, [
        Validators.min(this.minSubcool),
        Validators.max(this.maxSubcool)
    ]);

    compressorEffControl = new FormControl(this.compressorEffValue, [
        Validators.min(this.minCompressEff),
        Validators.max(this.maxCompressEff),
        isNumberValidator()
    ]);

    powerControl = new FormControl(this.powerValue, [
        Validators.min(this.minPower),
        isNumberValidator()
    ]);


    engineEffControl = new FormControl(this.engineEffValue, [
        Validators.min(this.minEngineEff),
        Validators.max(this.maxEngineEff),
        isNumberValidator()
    ]);

    powerTypeControl = new FormControl(this.powerTypeValue);


    // ----------------- End Definition of Form Controls ------------------------


    // ----------------- Start automated updates of number inputs with sliders and vice versa ------------------------

    onAmbSliderChange(ambT: number) {
        this.ambTempControl.setValue(ambT);
    }

    evapEmit() {
        this.evapTemp.emit(this.evapValue);
        this.form.get('evapTempControl')?.updateValueAndValidity();
    }

    onEvapSliderChange(evapT: number) {
        this.evapTempControl.setValue(evapT);
    }

    condEmit() {
        this.condTemp.emit(this.condValue);
    }

    onCondSliderChange(condT: number) {
        this.condTempControl.setValue(condT);
        this.form.get('condTempControl')?.updateValueAndValidity();
    }

    // ----------------- End automated updates of number inputs with sliders and vice versa ------------------------


    // do this on initialization of page (time sensitive)
    ngOnInit() {
        this.form.controls['ambTempControl'].disable();
        this.ambAirUsageControl.disable();
        this.get_refrigerant_by_id(this.selected);

        this.form.statusChanges.subscribe(() => {
            // add form reacivity to check if error occurs on the form
            this.validationError.emit(this.form.errors?.['sourceLessThanSink']);
        })
    }

    // get all refrigerants after page initialization (not time sensitive)
    ngAfterViewInit() {
        this.get_refrigerants();
    }


    // ----------------- Start refrigeration service call functions ------------------------
    get_refrigerants(): void {
        this.refrigeration_service.getAll().subscribe(data => {

            if (data !== null) {
                this.refrigerants = data;
            }
        });
    }

    get_refrigerant_by_id(id?: number): void {
        if (id != undefined) {
            this.refrigeration_service.getById(id).subscribe(ref => {
                if (ref !== null) {

                    // reset min and max for evap and cond T
                    this.minEvapT = -30;
                    this.maxEvapT = 40;
                    this.minCondT = -20;
                    this.maxCondT = 63;



                    // set min for evap max for cond for speicific refrigerants

                    if (ref.name == 'R290') {
                        this.maxCondT = 95;
                    }

                    if (ref.name == 'R744') {
                        this.maxCondT = 30;
                        this.minEvapT = -18;
                        this.maxEvapT = 25;
                    }

                    if (ref.name == 'R717') {
                        this.minEvapT = -40;
                        this.maxCondT = 130;
                    }

                    if (ref.name == 'R1234ze') {
                        this.minEvapT = -12;
                    }

                    if (['R600a', 'R22', 'R32', 'R410a', 'R404a'].includes(ref.name)) {
                        this.minEvapT = -40;
                    }



                    this.evapTempControl.setValidators([
                        Validators.required,
                        Validators.min(this.minEvapT),
                        Validators.max(this.maxEvapT)
                    ]);

                    this.evapTempControl.updateValueAndValidity();


                    this.condTempControl.setValidators([
                        Validators.required,
                        Validators.min(this.minCondT),
                        Validators.max(this.maxCondT)
                    ]);

                    this.condTempControl.updateValueAndValidity();


                    this.refrigerantSelected.emit(ref);
                    this.updateAmbientTemperatureValidators();
                    this.applyHeatTransferDegree();
                }
            });
        }
    }
    // ----------------- End refrigeration service call functions ------------------------


    // set the amb temp as used and adjust the evap / cond temp with the heat transfer degree of air and the subcool / superheat value
    applyHeatTransferDegree(): void {
        const ambT = this.ambTempControl.value;
        const superheat = this.superheatControl.value ?? this.superheatValue;
        const subcool = this.subcoolControl.value ?? this.subcoolValue;

        if (ambT === null || ambT === undefined) {
            return;
        }

        if (this.ambAirUsageControl.value === 'Sink') {

            const calculatedCondT =
                ambT + this.airHeatTransferDegree + subcool;

            if (
                calculatedCondT >= this.minCondT &&
                calculatedCondT <= this.maxCondT
            ) {
                this.condTempControl.setValue(
                    calculatedCondT,
                    { emitEvent: false }
                );

                this.condValue = calculatedCondT;
            }
        }

        if (this.ambAirUsageControl.value === 'Source') {

            const calculatedEvapT =
                ambT - this.airHeatTransferDegree - superheat;

            if (
                calculatedEvapT >= this.minEvapT &&
                calculatedEvapT <= this.maxEvapT
            ) {
                this.evapTempControl.setValue(
                    calculatedEvapT,
                    { emitEvent: false }
                );

                this.evapValue = calculatedEvapT;
            }
        }

        // IMPORTANT:
        // Recalculate the allowed ambient temperature based on
        // the current superheat/subcool value.
        this.updateAmbientTemperatureValidators();

    }

    formHasSourceLessThanSinkError(): boolean { return this.form.hasError('sourceLessThanSink'); }

    hasIndividualTemperatureError(): boolean {
        return (
            this.ambTempControl.hasError('required') ||
            this.ambTempControl.hasError('min') ||
            this.ambTempControl.hasError('max') ||
            this.evapTempControl.hasError('required') ||
            this.evapTempControl.hasError('min') ||
            this.evapTempControl.hasError('max') ||
            this.condTempControl.hasError('required') ||
            this.condTempControl.hasError('min') ||
            this.condTempControl.hasError('max')
        );
    }

    showSourceLessThanSinkError(): boolean {
        return (
            this.form.hasError('sourceLessThanSink') &&
            !this.hasIndividualTemperatureError()
        );
    }


    private updateAmbientTemperatureValidators(): void {
        let minAmb = -20;
        let maxAmb = 40;

        const superheat = this.superheatControl.value ?? this.superheatValue;
        const subcool = this.subcoolControl.value ?? this.subcoolValue;

        if (this.ambAirUsedControl.value) {

            if (this.ambAirUsageControl.value === 'Source') {
                // evapT = ambT - airHeatTransferDegree - superheat
                // Therefore:
                // ambT >= minEvapT + airHeatTransferDegree + superheat

                minAmb = Math.max(
                    -20,
                    this.minEvapT + this.airHeatTransferDegree + superheat
                );
            }

            if (this.ambAirUsageControl.value === 'Sink') {
                // condT = ambT + airHeatTransferDegree + subcool
                // Therefore:
                // ambT <= maxCondT - airHeatTransferDegree - subcool

                maxAmb = Math.min(
                    40,
                    this.maxCondT - this.airHeatTransferDegree - subcool
                );
            }
        }

        this.minAmbT = minAmb;
        this.maxAmbT = maxAmb;

        this.ambTempControl.setValidators([
            Validators.required,
            Validators.min(minAmb),
            Validators.max(maxAmb)
        ]);

        this.ambTempControl.updateValueAndValidity({
            emitEvent: false
        });
    }
}



