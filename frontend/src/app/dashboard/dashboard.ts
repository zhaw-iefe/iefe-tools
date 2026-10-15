import { Component, inject, ViewChild } from '@angular/core';
import { DashboardModule } from './dashboard.module'
import { RefrigerantService } from '../services/refrigerant.service';
import { Refrigerant } from '../models/refrigerant.model';
import { LogphChartComponent } from '../logph-chart-component/logph-chart-component';
import { FormComponent } from '../form-component/form-component';
import { firstValueFrom } from 'rxjs';
import { RefrigerationCircuit } from '../models/refrigeration.circuit.model';
import { DecimalPipe } from '@angular/common';
import { ExportService } from '../services/export.service';
import { HeatTransferModel } from '../models/heat.transfer.model';
import { MatSnackBar } from '@angular/material/snack-bar';



@Component({
  selector: 'app-dashboard',
  imports: [DashboardModule, FormComponent, LogphChartComponent, DecimalPipe],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
  providers: [RefrigerantService]
})
export class Dashboard {

  @ViewChild(LogphChartComponent) logPhComponent!: LogphChartComponent; // make dashboard a parent of logphComponent, so that the log ph chart can be updated when form input changes

  snackBar = inject(MatSnackBar)

  selected: number = 0; // id of refrigerant
  refrigerant_name: string = '';
  refrigerant_suffix: string = '';
  refrigerant_GWP: string = '';
  refrigerant_PFOA: string = '';
  refrigerants: Refrigerant[] = [];
  refrigeration_service = inject(RefrigerantService); // make instance of refrigeration service for http calls
  export_service = inject(ExportService)

  // distinction between use cases of source and sink temperature
  ambAirUsed: boolean = false; // default is that source / sink are not bound to ambient air
  ambAirUsage = 'Sink'; // when ambient air is used, default is that amb air is sink

  ambTemperature: number = 23; // default ambient temperature
  evapTemp: number = 7; // default evaporation temperature
  condTemp: number = 35; // default condensation temperature
  superheat: number = 3; // default superheat
  subcool: number = 3; // default subcool 
  compressorEff = 0.7; // isentropic efficiency of compressor 
  engineEff = 0.9; // engine efficiency of engine powering compressor
  refrigerator_circuit!: RefrigerationCircuit; // instance of refrigeration circuit marked with ! as definitly
  powerType = 'Q0'; // if machine is used to cool or heat, default is to cool
  power = 10; // default power in kW

  // energy balance variables
  Q0 = 0;
  QC = 0;
  massflow = 0;
  Pel = 0;
  COP = 0;
  EER = 0;
  carnotPower = 0;
  etaC = 0;
  hasSourceSinkError = false;

  oldUseCase = 0; // initialise with 0, as no refrigerant was displayed in logph diagram yet
  isExportDisabledTime = false;


  removeRefCycleFromPlot(hasError: boolean) {
    this.logPhComponent.removeRefCircuit(hasError);
    this.hasSourceSinkError = hasError;
  }

  plotLogPh(ref: Refrigerant) {
    this.get_refrigerant_by_id(ref.id);
  }

  // is ambient air used in system
  setAmbAirUsed(changedParams: HeatTransferModel) {
    if (this.logPhComponent) {
      if (changedParams.ambAirUsed !== undefined) {
        this.ambAirUsed = changedParams.ambAirUsed;
        this.evapTemp = changedParams.evapTemp;
        this.condTemp = changedParams.condTemp;

        if (changedParams.ambAirUsed && this.selected !== 0) {
          this.logPhComponent.addAmbIsothermToPlot();
        } if (!changedParams.ambAirUsed && this.selected !== 0) {
          this.logPhComponent.removeAmbIsothermFromPlot();
        }
        this.getRefrigeratorCircuit();
      }
    }
  }

  // is ambient air used as sink or source in system
  setAmbAirUsage(changedParams: HeatTransferModel) {
    if (changedParams.ambAirUsage !== undefined) {
      if (changedParams.ambAirUsage !== this.ambAirUsage) {
        this.ambAirUsage = changedParams.ambAirUsage;
        this.ambTemperature = changedParams.ambTemp;
        this.evapTemp = changedParams.evapTemp;
        this.condTemp = changedParams.condTemp;


        this.getRefrigeratorCircuit();
        this.setAmbTemp(false);

      }
    }
  }

  async setAmbTemp(newRefSelected: boolean, changedParams?: HeatTransferModel,): Promise<void> {
    // set amb Temp exactly to where the user enters it.
    if (changedParams != undefined) {
      if (changedParams.ambTemp !== undefined) {
        this.ambTemperature = changedParams.ambTemp;
        this.evapTemp = changedParams.evapTemp;
        this.condTemp = changedParams.condTemp;

        if (this.selected !== 0) {
          // get ambient isotherm
          const iso = await firstValueFrom(
            this.refrigeration_service.getIsothermByTemp(this.refrigerant_name, this.ambTemperature)
          );
          if (iso !== null) {
            this.getRefrigeratorCircuit();
            this.logPhComponent.plotAmbIsotherm(iso, newRefSelected, this.ambAirUsed);
          }
        }
      }
    }
  }


  setEvapTemp(evapT: number) {
    this.evapTemp = evapT;
    if (this.selected !== 0) {
      this.getRefrigeratorCircuit();
    }
  }

  setCondTemp(condT: number) {
    this.condTemp = condT;
    if (this.selected !== 0) {
      this.getRefrigeratorCircuit();
    }
  }

  setSuperheat(changedParams: HeatTransferModel) {
    this.ambAirUsage = changedParams.ambAirUsage;
    this.ambTemperature = changedParams.ambTemp;
    this.evapTemp = changedParams.evapTemp;
    this.condTemp = changedParams.condTemp;
    this.superheat = changedParams.superheat;
    this.subcool = changedParams.subcool;

    if (this.selected !== 0) {
      this.getRefrigeratorCircuit();
      this.setAmbTemp(false)
    }
  }

  setSubcool(changedParams: HeatTransferModel) {
    this.ambAirUsage = changedParams.ambAirUsage;
    this.ambTemperature = changedParams.ambTemp;
    this.evapTemp = changedParams.evapTemp;
    this.condTemp = changedParams.condTemp;
    this.superheat = changedParams.superheat;
    this.subcool = changedParams.subcool;

    if (this.selected !== 0) {
      this.getRefrigeratorCircuit();
      this.setAmbTemp(false)
    }
  }

  setCompEff(eff: number) {
    this.compressorEff = eff;
    if (this.selected !== 0) {
      this.getRefrigeratorCircuit();
    }
  }

  setEngineEff(eff: number) {
    this.engineEff = eff;
    this.calculateEnergyBalance();
  }


  getRefrigeratorCircuit() {
    // check which case is here, make the validation and service call accordingly
    var usedEvapTemp: number = 0;
    var usedCondTemp: number = 0;
    var useCase: number = 0;

    usedEvapTemp = this.evapTemp;
    usedCondTemp = this.condTemp;

    // case 1: ref circuit based on amb temp (source) and cond temp (sink)
    if (this.ambAirUsed && this.ambAirUsage == 'Source') {
      useCase = 1;
    }

    //  case 2: ref circuit based on evap temp (source) and amb temp (sink)
    if (this.ambAirUsed && this.ambAirUsage == 'Sink') {
      useCase = 2;
    }

    // case 3: ref circuit based on evap temp (source) and cond temp (sink)
    if (!this.ambAirUsed) {
      useCase = 3;
    }


    if (this.refrigerant_name === '' || this.refrigerant_name === undefined || usedCondTemp < usedEvapTemp || this.selected == 0) {
      return
    }
    this.refrigeration_service.getRefrigeratorCircuit(this.refrigerant_name, usedEvapTemp, usedCondTemp, this.superheat, this.subcool, this.compressorEff).subscribe(refCircuit => {
      if (refCircuit !== null) {
        this.refrigerator_circuit = refCircuit;

        if (this.selected !== 0) {
          
          if (this.refrigerant_name === 'R1234ze') {
            // plot R1234ze with smaller enthalpy margin
            this.logPhComponent.plotRefrigerationCircuit(refCircuit, this.oldUseCase, useCase, true);  
          } else {
            this.logPhComponent.plotRefrigerationCircuit(refCircuit, this.oldUseCase, useCase);
          }
          
          this.oldUseCase = useCase; // set the oldUseCase to the current one for the next change
        }

        this.calculateEnergyBalance();
      }
    });

  }

  get_refrigerant_by_id(id: number): void {
    this.selected = id
    if (id !== undefined) {
      this.refrigeration_service.getById(id).subscribe(async ref => {
        if (ref !== null) {
          this.refrigerant_name = ref.name;
          this.refrigerant_suffix = ref.suffix;
          this.refrigerant_GWP = ref.GWP;
          this.refrigerant_PFOA = ref.PFOA;
          this.logPhComponent.plotLogPh(ref);

          // amb temp at last position in array
          if (this.selected !== 0) {
            const iso = await firstValueFrom(
              this.refrigeration_service.getIsothermByTemp(this.refrigerant_name, this.ambTemperature)
            );
            this.getRefrigeratorCircuit();
            if (iso !== null) {
              this.logPhComponent.plotAmbIsotherm(iso, true, this.ambAirUsed);
            }

          }
        }
      });
    }
  }


  calculateEnergyBalance(power?: number): void {
    if (this.refrigerator_circuit !== undefined) {
      if (power !== null && power !== undefined) {
        this.power = power;
      }

      var massflow = 0;

      if (this.powerType == 'Q0') {
        massflow = this.power / (this.refrigerator_circuit.h1 - this.refrigerator_circuit.h4);
        this.Q0 = this.power;
        this.QC = massflow * (this.refrigerator_circuit.h2 - this.refrigerator_circuit.h3);

      }
      if (this.powerType == 'QC') {
        massflow = this.power / (this.refrigerator_circuit.h2 - this.refrigerator_circuit.h3);
        this.QC = this.power;
        this.Q0 = massflow * (this.refrigerator_circuit.h1 - this.refrigerator_circuit.h4);
      }

      this.Pel = massflow * (this.refrigerator_circuit.h2 - this.refrigerator_circuit.h1) / this.engineEff;
      this.COP = this.QC / this.Pel;
      this.EER = Math.round(this.Q0 / this.Pel * 10) / 10;

      const Tc = this.condTemp + 273.15;
      const Te = this.evapTemp + 273.15;

      this.carnotPower = Te / (Tc - Te);
      this.etaC = Math.round(this.COP / this.carnotPower * 100) / 100;

      this.Q0 = Math.round(this.Q0 * 10) / 10;
      this.QC = Math.round(this.QC * 10) / 10;
      this.massflow = Math.round(massflow * 1000) / 1000;
      this.Pel = Math.round(this.Pel * 100) / 100;
      this.COP = Math.round(this.COP * 10) / 10;
      this.carnotPower = Math.round(this.carnotPower * 100) / 100;

    }

  }
  setPowerType(type: string): void {
    this.powerType = type;
    this.calculateEnergyBalance();
  }


  // get the scheme img and load it for the export
  imgElementToBase64(imgElement: any) {
    const canvas = document.createElement("canvas");
    canvas.width = imgElement.naturalWidth;
    canvas.height = imgElement.naturalHeight;

    const ctx = canvas.getContext("2d");
    if (ctx != null) {
      ctx.drawImage(imgElement, 0, 0);
    }

    return canvas.toDataURL("image/png");
  }


  async runExport() {
    if (this.isExportDisabledTime) return;

    this.isExportDisabledTime = true;

    this.export();

    setTimeout(() => this.isExportDisabledTime = false, 10000);

  }


  async export() {

    const img = document.getElementById("scheme")
    const schemeImgBase64 = this.imgElementToBase64(img);
    const logphChartImg = await this.logPhComponent.getChartImage();


    // prepare data for export
    const payload = {
      refrigerant: {
        Refrigerant: this.refrigerant_name + this.refrigerant_suffix,
        GWP: this.refrigerant_GWP,
        PFOA: this.refrigerant_PFOA
      },
      userInputs: [
        { label: 'System bound to ambient air', value: this.ambAirUsed.toString() },
        { label: 'Ambient Air used as', value: this.ambAirUsage.toString() },
        { label: 'Ambient temperature', value: this.ambTemperature.toFixed(2) + ' °C' },
        { label: 'Evaporation temperature', value: this.evapTemp.toFixed(2) + ' °C' },
        { label: 'Condensation temperature', value: this.condTemp.toFixed(2) + ' °C' },
        { label: 'Superheating', value: this.superheat.toFixed(2) + ' °C' },
        { label: 'Subcool', value: this.subcool.toFixed(2) + ' °C' },
        { label: 'Isentropic compressor efficiency', value: this.compressorEff.toFixed(2) },
        { label: 'Power', value: this.powerType + ' = ' + this.power.toFixed(2) + ' kW' },
        { label: 'Engine efficiency', value: this.engineEff.toFixed(2) }
      ],
      energyBalance: [
        { label: 'COP', value: this.COP.toFixed(2) },
        { label: 'EER', value: this.EER.toFixed(2) },
        { label: 'Massflow', value: this.massflow.toFixed(2) + ' kg/s' },
        { label: 'Electrical Power Input', value: this.Pel.toFixed(2) + ' kW' },
        { label: 'System Heat Input', value: this.Q0.toFixed(2) + ' kW' },
        { label: 'System Heat Output', value: this.QC.toFixed(2) + ' kW' },
        { label: 'Carnot Power Factor', value: this.carnotPower.toFixed(2) },
        { label: 'Carnot Grade', value: this.etaC.toFixed(2) }
      ],
      refrigerationCircuitPoints: [
        {
          label: 'Point 1', values: ['h = ' + this.refrigerator_circuit.h1.toFixed(2) + ' kJ/kg',
          'p = ' + this.refrigerator_circuit.p1.toFixed(2) + ' bar',
          'T = ' + this.refrigerator_circuit.t1.toFixed(2) + ' °C']
        },
        {
          label: 'Point 2', values: ['h = ' + this.refrigerator_circuit.h2.toFixed(2) + ' kJ/kg',
          'p = ' + this.refrigerator_circuit.p2.toFixed(2) + ' bar',
          'T = ' + this.refrigerator_circuit.t2.toFixed(2) + ' °C']
        },
        {
          label: 'Point 3', values: ['h = ' + this.refrigerator_circuit.h3.toFixed(2) + ' kJ/kg',
          'p = ' + this.refrigerator_circuit.p3.toFixed(2) + ' bar',
          'T = ' + this.refrigerator_circuit.t3.toFixed(2) + ' °C']
        },
        {
          label: 'Point 4', values: ['h = ' + this.refrigerator_circuit.h4.toFixed(2) + ' kJ/kg',
          'p = ' + this.refrigerator_circuit.p4.toFixed(2) + ' bar',
          'T = ' + this.refrigerator_circuit.t4.toFixed(2) + ' °C']
        }
      ],
      schemeImg: schemeImgBase64,
      logphChartImg: logphChartImg
    };

    // whith export service start pdf export
    // TODO ensure that snackbar comes again, when retry also fails
    this.export_service.export_pdf(payload).subscribe({

      error: () => {

        const message = 'Could not export PDF';
        this.snackBar.open(message, 'Retry', {
          duration: 5000
        }).onAction().subscribe(() => {
          this.export_service.export_pdf(payload).subscribe();
        });
      }
    });
  }

  downloadDisabled(): boolean {
    if (this.COP !== 0 && !this.hasSourceSinkError) {
      return false;
    } else {
      return true;
    }
  }

  downloadDisabledTime(): boolean {
    if (!this.isExportDisabledTime) {
      return false;
    } else {
      return true;
    }
  }
}
