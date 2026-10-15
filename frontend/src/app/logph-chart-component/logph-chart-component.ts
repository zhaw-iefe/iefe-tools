import { AfterViewInit, Component, ElementRef, HostListener, Inject, PLATFORM_ID, ViewChild } from '@angular/core';
import { Refrigerant } from '../models/refrigerant.model';
import { RefrigerationCircuit } from '../models/refrigeration.circuit.model';
import { Isotherm } from '../models/isotherm.model';
import { isPlatformBrowser } from '@angular/common';



@Component({
  selector: 'logph-chart-component',
  imports: [],
  templateUrl: './logph-chart-component.html',
  styleUrl: './logph-chart-component.css'
})
export class LogphChartComponent implements AfterViewInit {

  constructor(@Inject(PLATFORM_ID) private platformId: Object) { }

  @ViewChild('chartDiv', { static: true }) chartDiv!: ElementRef;

  plotly: any;
  savedRefrigerationCircuit: any

  private readonly plotFontFamily = 'arial, helvetica, sans-serif';
  private customResetButton: any;
  private config: any;

  private isSmallWidth = 800
  private isVerySmallWidth = 300

  @HostListener('window:resize')


  onResize() {
    if (!this.plotly || !this.chartDiv?.nativeElement) {
      return;
    }

    const width = this.chartDiv?.nativeElement?.clientWidth ?? window.innerWidth;

    const isSmall = width <= this.isSmallWidth;
    const isVerySmall = width <= this.isVerySmallWidth;

    this.updateIsovaporLabels(isSmall, isVerySmall)


    const layout = this.getLogPhLayout(
      isSmall,
      isVerySmall,
      {
        xRange: this.globalLayout?.xaxis?.range,
        yRange: this.globalLayout?.yaxis?.range,
        title: this.globalLayout?.title?.text,
      });

    this.globalLayout = layout;

    this.plotly.relayout('plot', layout);

    // Let Plotly recalculate the actual drawing area
    this.plotly.Plots.resize('plot');
  }



  async ngAfterViewInit() {
    if (isPlatformBrowser(this.platformId)) {
      // Only import Plotly in the browser - no Server Side Rendering
      const PlotlyModule = await import('plotly.js-basic-dist');


      this.plotly = PlotlyModule.default || PlotlyModule;

      this.customResetButton = {
        name: 'Custom Reset',
        icon: this.plotly.Icons.home,

        click: (gd: any) => {
          this.resetToRefrigerationCircuitView()
        }
      };

      this.config = {
        responsive: true,
        scrollZoom: false,
        displayModeBar: true,
        displaylogo: false,
        modeBarButtonsToRemove: ['pan2d', 'resetScale2d', 'autoScale2d', 'select2d', 'lasso2d'],
        modeBarButtonsToAdd: [this.customResetButton]
      }


      this.plotEmptyLogPh();
    }
  }

  data: any = []
  ref: any;

  globalLayout: any
  ambIso: any;



  linspace(yStart: number, yEnd: number, num: number): number[] {
    if (num <= 1) return [yStart];
    const step = (yEnd - yStart) / (num - 1);
    return Array.from({ length: num }, (_, i) => yStart + i * step);
  }


  // setup logph diagram empty so when opening the website it is filled out
  plotEmptyLogPh() {

    const width = this.chartDiv.nativeElement.clientWidth;
    const isSmall = width <= this.isSmallWidth;
    const isVerySmall = width <= this.isVerySmallWidth;

    const layout = this.getLogPhLayout(
      isSmall,
      isVerySmall
    );

    this.globalLayout = layout;

    this.plotly.newPlot(
      "plot",
      [],
      layout,
      this.config
    );
  }


  plotLogPh(ref: Refrigerant) {
    this.data = [];
    this.ref = ref;

    var y_start: number = 0
    var y_end: number = 0

    if (ref.name === 'R744') {
      y_start = Math.log10(ref.p_diagram_start);
    } else {
      y_start = Math.log10(ref.p_diagram_start) * 0.95;
    }

    y_end = (Math.log10(ref.p_crit) - 5) * 1.1;

    var x_start: number = 0;
    var x_end: number = 0;

    x_start = ref.h_boilingline[0] - 50;

    x_end = Math.max.apply(Math, ref.h_dewline.map(function (o) { return o; })) + 50


    // plot isentropics and add to first position in data array, so that it is only shown until the boiling / dewline
    var i = 0
    var shown = false
    for (const isentropic of ref.isentropics) {
      shown = false;
      const x = isentropic.h_isentropic;
      const y = isentropic.p_isentropic;

      const name = isentropic.name.endsWith('0') ? isentropic.name.slice(0, -1) : isentropic.name

      var isent = {
        x: x,
        y: y,
        name: 'Isentropics',
        legendgroup: 'Isentropics',
        showlegend: (i == 0),
        mode: 'lines',
        line: {
          color: '#9cb4df',
          width: 2
        },
        hoverlabel: {
          bgcolor: "rgba(255,255,255,0.8)",
          bordercolor: "#9cb4df",
          font: {
            family: this.plotFontFamily,
            size: 18,
            color: "black"
          }
        },
        hovertemplate: name, // show the name of the isentropic during the hover,
        hovermode: 'closest'
      }
      this.data.push(isent)
      i += 1;
    }


    var boiling_line = {
      x: ref.h_boilingline,
      y: ref.p_boilingline,
      name: 'Boiling line',
      showlegend: false,
      mode: 'lines',
      line: {
        color: 'gray',
        width: 1
      },
      hoverlabel: {
        bgcolor: "rgba(255,255,255,0.8)",
        bordercolor: "gray",
        font: {
          family: this.plotFontFamily,
          size: 18,
          color: "black"
        }
      },
      hovertemplate: 'h: %{x:.1f} kJ/kg<br>' +
        'p: %{y:.1f} bar'
    }

    var dewline = {
      x: ref.h_dewline,
      y: ref.p_dewline,
      name: 'Dew line',
      showlegend: false,
      mode: 'lines',
      line: {
        color: 'gray',
        width: 1
      },
      fill: 'tonexty', // fill area between current trace (dewline) and previous trace (boiling_line)
      fillcolor: '#f4f3f6',
      hoverlabel: {
        bgcolor: "rgba(255,255,255,0.8)",
        bordercolor: "gray",
        font: {
          family: this.plotFontFamily,
          size: 18,
          color: "black"
        }
      },
      hovertemplate: 'h: %{x:.1f} kJ/kg<br>' +
        'p: %{y:.1f} bar'
    }

    var under_boiling_under_dew_line = {
      x: [ref.h_boilingline[1], 5000],
      y: [ref.p_boilingline[0], ref.p_boilingline[0]],
      name: 'hide isentropics underneath boiling/dew line',
      showlegend: false,
      mode: 'lines',
      line: {
        color: '#f4f3f6',
        width: 1
      },
      fill: 'tozeroy', // fill area underneath dome that no isentropics are shown
      fillcolor: '#f4f3f6',
      hoverinfo: 'none'
    }

    this.data.push(boiling_line, dewline, under_boiling_under_dew_line);

    // manually make the grid to show in the area of the filled form
    var h_points: number[] = [];
    let h_current = Math.ceil(x_start / 50) * 50 - 100;
    while (h_current <= x_end + 100) {
      h_points.push(h_current);
      h_current += 50;
    }

    h_points.forEach((h_point) => {
      var h_grid_line = {
        x: [h_point, h_point],
        y: [0, 500],
        mode: 'line',
        line: {
          color: '#e4e4e7',
          width: 1
        },
        hoverinfo: 'none',
        showlegend: false
      }

      this.data.push(h_grid_line)
    });


    // create list of all log values along the y-axis to display the axis grid over the filled area
    var p_points = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 200];

    p_points.forEach((p_point) => {
      var p_grid_line = {
        x: [0, 2000],
        y: [p_point, p_point],
        mode: 'line',
        line: {
          color: '#e4e4e7',
          width: 1
        },
        hoverinfo: 'none',
        showlegend: false
      }
      this.data.push(p_grid_line)
    });



    i = 0
    for (const isotherm of ref.isotherms) {
      let shown = false;
      const x = isotherm.h_isotherm;
      const y = isotherm.p_isotherm;
      const text_h = x.map((xh) => xh === isotherm.h_boilingpoint || xh === isotherm.h_dewpoint ? isotherm.temperature - 273 : null);
      const text_p = y.map((yp) => {
        if (yp >= ref.p_diagram_end * 0.7 &&
          yp <= ref.p_diagram_end * 0.8 &&
          !shown) {
          shown = true;
          return isotherm.temperature - 273
        }
        return null;
      });

      const text_merged = text_h.map((v, i) => v ?? text_p[i]);
      const temperature = isotherm.temperature - 273;

      var isoth = {
        x: x,
        y: y,
        name: 'Isotherms',
        legendgroup: 'Isotherms',
        showlegend: (i == 0),
        mode: 'lines+text',
        line: {
          color: 'gray',
          width: 2,
          dash: 'dash'
        },
        text: text_merged,
        textposition: 'top left',
        textfont: {
          family: this.plotFontFamily,
          size: 14,
          color: '#404040'
        },
        hoverlabel: {
          bgcolor: "rgba(255,255,255,0.8)",
          bordercolor: "#404040",
          font: {
            family: this.plotFontFamily,
            size: 18
          }
        },
        hovertemplate: 'h: %{x:.1f} kJ/kg<br>' +
          'p: %{y:.1f} bar<br>' +
          'T: ' + temperature + ' °C'
      }
      this.data.push(isoth);
      i += 1
    }

    const width = this.chartDiv?.nativeElement?.clientWidth ?? window.innerWidth;
    const isSmall = width <= this.isSmallWidth;
    const isVerySmall = width <= this.isVerySmallWidth;

    const isovaporNamesToShow =
      isVerySmall ? ['x=0.9', 'x=0.7', 'x=0.5', 'x=0.3'] :
        isSmall ? ['x=0.9', 'x=0.7', 'x=0.5', 'x=0.3'] :
          ['x=0.9', 'x=0.8', 'x=0.7', 'x=0.6', 'x=0.5', 'x=0.4', 'x=0.3', 'x=0.2', 'x=0.1']
      ;

    var j = 0

    // Initiale Position der Beschriftung
    const initialY = ref.p_diagram_start + 0.1;

    for (const isovapor of ref.isovapors) {

      const x = isovapor.h_isovapor;
      const y = isovapor.p_isovapor;


      const showName = isovaporNamesToShow.includes(isovapor.name);

      const text: (string | null)[] = y.map(() => null);


      // Index finden, der der gewünschten y-Position am nächsten ist
      let initialLabelIndex = -1;
      let minDistance = Infinity;

      for (let i = 0; i < y.length; i++) {
        const distance = Math.abs(y[i] - initialY);

        if (distance < minDistance) {
          minDistance = distance;
          initialLabelIndex = i;
        }
      }

      // Initiales Label setzen
      if (showName && initialLabelIndex !== -1) {
        text[initialLabelIndex] = isovapor.name;
      }

      const isox = {
        x: x,
        y: y,

        isovaporName: isovapor.name,

        // Position des permanenten Initial-Labels
        initialLabelIndex: initialLabelIndex,

        name: 'Isovapors',
        legendgroup: 'Isovapors',
        showlegend: (j == 0),
        mode: 'lines+text',
        line: {
          color: 'gray',
          width: 1
        },

        customdata: y.map(() => isovapor.name),

        // Originalzustand des Labels speichern
        originalText: [...text],
        text: text,
        textposition: 'top',
        textfont: {
          family: this.plotFontFamily,
          size: 14,
          color: '#404040'
        },

        hoverlabel: {
          bgcolor: "rgba(255,255,255,0.8)",
          bordercolor: "#404040",
          font: {
            family: this.plotFontFamily,
            size: 18
          }
        },
        hovertemplate:
          '%{customdata}<br>' +
          'h: %{x:.1f} kJ/kg<br>' +
          'p: %{y:.1f} bar'
      }
      this.data.push(isox);
      j += 1
    }

    var critPoint = {
      x: [ref.h_crit],
      y: [ref.p_crit / 100000],
      customdata: [[ref.T_crit - 273.15]],
      name: 'Critical Point',
      type: 'scatter',
      mode: 'markers',
      marker: {
        color: 'black',
        size: 10
      },
      hovertemplate:
        'h: %{x:.1f} kJ/kg<br>' +
        'p: %{y:.1f} bar<br>' +
        'T: %{customdata[0]:.1f} °C',
      hoverlabel: {
        bgcolor: "rgba(255,255,255,0.7)",
        bordercolor: "black",
        font: {
          family: this.plotFontFamily,
          size: 18
        }
      },
    };

    this.data.push(critPoint)


    const layout = this.getLogPhLayout(
      isSmall,
      isVerySmall,
      {
        xRange: [x_start, x_end],
        yRange: [y_start, y_end],
        title: ref.suffix?.length > 1
          ? `${ref.name}${ref.suffix} <br>` + `<span style="font-size: 14px">(GWP = ${ref.GWP}, PFOA = ${ref.PFOA})</span>`
          : `${ref.name} <br>` + `<span style="font-size: 14px">(GWP = ${ref.GWP}, PFOA = ${ref.PFOA})</span>`
      });

    this.globalLayout = layout;

    this.plotly.newPlot(
      "plot",
      this.data,
      layout,
      this.config
    );
  }


  removeAmbIsothermFromPlot() {
    this.removeAmbIsoFromData();
    this.plotly.react('plot', this.data, this.globalLayout)
  }

  addAmbIsothermToPlot() {
    this.data = [...this.data, this.ambIso]
    this.plotly.react('plot', this.data, this.globalLayout)
  }

  plotAmbIsotherm(ambIso: Isotherm, newRefSelected: boolean, ambAirUsed: boolean) {

    const ambientTemp = ambIso.temperature - 273;

    const ambTemp = {
      x: ambIso.h_isotherm,
      y: ambIso.p_isotherm,
      mode: 'lines',
      line: {
        color: '#70ad47',
        width: 6,
        dash: 'dot'
      },
      name: 'Ambient temperature',
      hovertemplate: 'h: %{x:.1f} kJ/kg<br>' +
        'p: %{y:.1f} bar<br>' +
        'T: ' + ambientTemp + ' °C'
    };

    this.ambIso = ambTemp;

    if (ambAirUsed) {
      if (!newRefSelected) {
        this.data = this.data.filter((_: number, i: number) => i !== this.data.length - 1)
      }
      this.data = [...this.data, ambTemp]     // put the ambient isotherm at the last place of the trace list with index = data.length - 1

      this.plotly.react('plot', this.data, this.globalLayout)
    }
  }


  plotRefrigerationCircuit(refCircuit: RefrigerationCircuit, oldUseCase: number, useCase: number, small_enthalpy_margin: boolean = false) {
    this.savedRefrigerationCircuit = refCircuit;
    const x = [refCircuit.h1, refCircuit.h2, refCircuit.h3, refCircuit.h4, refCircuit.h1]
    const y = [refCircuit.p1, refCircuit.p2, refCircuit.p3, refCircuit.p4, refCircuit.p1]
    const temp = [refCircuit.t1, refCircuit.t2, refCircuit.t3, refCircuit.t4, refCircuit.t1]
    const density = [refCircuit.roh1, refCircuit.roh2, refCircuit.roh3, refCircuit.roh4, refCircuit.roh1]

    const customdata = temp.map((temperature, i) => [
      temperature,
      density[i]
    ]);

    var refrigerationCircuit = {
      x: x,
      y: y,
      customdata: customdata,
      text: ['1', '2', '3', '4'],
      textposition: ['bottom right', 'top right', 'top left', 'bottom left'],
      showlegend: true,
      mode: 'lines+markers+text',
      textfont: {
        family: this.plotFontFamily,
        size: 20,
        color: '#5b9bd6',
        weight: 750
      },
      line: {
        color: '#5b9bd6',
        width: 4
      },
      name: 'Refrigeration circuit',
      hoverlabel: {
        bgcolor: "rgba(255,255,255,0.8)",
        bordercolor: "#5b9bd6",
        font: {
          family: this.plotFontFamily,
          size: 18,
          color: "black"
        }
      },
      hovertemplate:
        'h: %{x:.1f} kJ/kg<br>' +
        'p: %{y:.1f} bar<br>' +
        'T: %{customdata[0]:.1f} °C<br>' +
        'ρ: %{customdata[1]:.1f} kg/m3'
    };


    // first call to log p, h
    if (oldUseCase == 0 && useCase == 1 || oldUseCase == 0 && useCase == 2) { // amb temp shown
      this.data.splice(this.data.length - 1, 0, refrigerationCircuit) // add circuit at second-to-last position in array
    }

    if (oldUseCase == 0 && useCase == 3) { // no amb temp
      this.data.push(refrigerationCircuit) // add circuit at last position in array
    }

    // not first call to log p, h and oldUseCase = 1 or 2 and useCase = 1 or 2
    if (oldUseCase == 1 && useCase == 2 || oldUseCase == 2 && useCase == 1 || oldUseCase == 1 && useCase == 1 || oldUseCase == 2 && useCase == 2) {
      this.removeRefCircuit();

      this.data.splice(this.data.length - 1, 0, refrigerationCircuit) // add circuit at second-to-last position in array
    }

    // not first call and oldUseCase = 1 or 2 and useCase = 3
    if (oldUseCase == 1 && useCase == 3 || oldUseCase == 2 && useCase == 3) {

      this.removeAmbIsoFromData();

      this.data.push(refrigerationCircuit) // add circuit at last position in array
    }

    if (oldUseCase == 3 && useCase == 3) {
      // if needed because function can be called multiple times and data can be filtered which is supposed to be shown in diagram
      if (this.data[this.data.length - 1].name == 'Refrigeration circuit') {
        this.removeRefCircuit();
      }
      this.data.push(refrigerationCircuit) // add circuit at last position in array
    }

    if (oldUseCase == 3 && useCase == 1 || oldUseCase == 3 && useCase == 2) { // amb temp already added at last position in array at other point
      this.removeRefCircuit();
      this.data.splice(this.data.length - 1, 0, refrigerationCircuit) // add circuit at second-to-last position in array
    }


    // update axis range so that the whole ref circuit is shown -> different range for R1234ze

    this.setRefrigerationCircuitAxisRange(
      refCircuit,
      small_enthalpy_margin
    );

    this.plotly.react(
      'plot',
      this.data,
      this.globalLayout
    );
  }


  removeAmbIsoFromData() {
    this.data = this.data.filter(
      (trace: { name?: string }) => trace.name !== 'Ambient temperature'
    );
  }

  removeRefCircuit(hasError?: boolean): void {
    this.data = this.data.filter(
      (trace: { name?: string }) => trace.name !== 'Refrigeration circuit'
    );
    if (hasError) {
      this.plotly.react('plot', this.data, this.globalLayout)
    }
  }



  async exportChartBase64(): Promise<string> {
    const dataUrl = await this.plotly.toImage(
      this.chartDiv.nativeElement,
      {
        format: 'png',
        width: 900,
        height: 600,
        scale: 2   // high quality for PDF
      }
    );

    return dataUrl; // already data:image/png;base64,...
  }

  async getChartImage(): Promise<string> {
    return await this.exportChartBase64();
  }


  private getLogPhLayout(
    isSmall: boolean,
    isVerySmall: boolean, options?: {
      xRange?: [number, number];
      yRange?: [number, number];
      title?: string;
    }) {

    return {
      // Default font for the entire Plotly chart
      font: {
        family: this.plotFontFamily
      },
      title: options?.title
        ? {
          text: options.title,
          font: {
            family: this.plotFontFamily,
            size: isVerySmall ? 12 : isSmall ? 16 : 19
          }
        }
        : undefined,

      xaxis: {
        title: {
          text: 'Enthalpy [kJ/kg] (IIR)',
          font: {
            size: isVerySmall ? 12 : isSmall ? 14 : 17,
            family: this.plotFontFamily
          },
          standoff: isVerySmall ? 12 : isSmall ? 14 : 17
        },
        range: options?.xRange ?? [50, 500],
        zeroline: true
      },

      yaxis: {
        title: {
          text: 'Pressure [bar]',
          font: {
            size: isVerySmall ? 12 : isSmall ? 14 : 17,
            family: this.plotFontFamily
          }
        },
        type: 'log',
        range: options?.yRange ?? [0, 2],
        showline: true
      },

      hoverlabel: {
        bgcolor: 'rgba(255, 255, 255, 0.7)',
        font: {
          family: this.plotFontFamily,
          size: isVerySmall ? 12 : isSmall ? 14 : 17,
          color: 'black'
        }
      },

      legend: {
        orientation: 'h',
        x: 0.5,
        xanchor: 'center',
        y: isVerySmall ? -0.1 : isSmall ? -0.22 : -0.1,
        yanchor: 'top',
        font: {
          family: this.plotFontFamily,
          size: isVerySmall ? 12 : isSmall ? 14 : 17
        }
      },

      margin: {
        l: isVerySmall ? 45 : isSmall ? 55 : 80,
        r: isVerySmall ? 10 : 20,
        t: isVerySmall ? 50 : isSmall ? 75 : 90,
        b: isVerySmall ? 60 : isSmall ? 70 : 80
      },

      plot_bgcolor: '#f4f3f6',
      paper_bgcolor: '#f4f3f6'
    };
  }


  private updateIsovaporLabels(isSmall: boolean, isVerySmall: boolean) {

    const namesToShow =
      isVerySmall ? ['x=0.9', 'x=0.7', 'x=0.5', 'x=0.3'] :
        isSmall ? ['x=0.9', 'x=0.7', 'x=0.5', 'x=0.3'] :
          null;

    this.data.forEach((trace: any) => {

      if (trace.legendgroup !== 'Isovapors') {
        return;
      }

      const showName =
        namesToShow === null ||
        namesToShow.includes(trace.isovaporName);

      trace.text = showName
        ? trace.originalText
        : trace.y.map(() => null);
    });
  }



  private setRefrigerationCircuitAxisRange(
    refCircuit: RefrigerationCircuit,
    small_enthalpy_margin: boolean = false
  ): void {

    const margin = small_enthalpy_margin ? 50 : 100;

    this.globalLayout.xaxis.range = [
      refCircuit.h3 - margin,
      refCircuit.h2 + margin
    ];

    this.globalLayout.yaxis.range[1] =
      Math.log10(refCircuit.p3 + 20);
  }




  private resetToRefrigerationCircuitView(): void {
    if (!this.plotly || !this.savedRefrigerationCircuit) {
      return;
    }

    const width = this.chartDiv?.nativeElement?.clientWidth ?? window.innerWidth;

    const isSmall = width <= this.isSmallWidth;
    const isVerySmall = width <= this.isVerySmallWidth;

    this.updateIsovaporLabels(isSmall, isVerySmall);

    const layout = this.getLogPhLayout(
      isSmall,
      isVerySmall,
      {
        title: this.globalLayout?.title?.text
      }
    );

    this.globalLayout = layout;

    this.setRefrigerationCircuitAxisRange(
      this.savedRefrigerationCircuit,
      false
    );

    this.plotly.react(
      'plot',
      this.data,
      this.globalLayout
    );
  }
}