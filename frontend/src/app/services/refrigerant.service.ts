import { Inject, inject, Injectable, PLATFORM_ID } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, of } from 'rxjs';
import { Refrigerant } from '../models/refrigerant.model';
import { Isotherm } from '../models/isotherm.model';
import { RefrigerationCircuit } from '../models/refrigeration.circuit.model';
import { isPlatformBrowser } from '@angular/common';
import { environment } from '../../environments/environment';


@Injectable({
  providedIn: 'root'
})
export class RefrigerantService {

  private apiURL = environment.apiUrl;
  private refrigerantURL = this.apiURL + '/api/refrigerants/'
  private isothermURL = this.apiURL + '/api/isotherms/'
  private refCircuitURL = this.apiURL + '/api/refcircuit/'
  private http = inject(HttpClient)

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object
  ) {}
  
  getById(id: number): Observable<Refrigerant> {
    if (!isPlatformBrowser(this.platformId)) {
      return of();
    }
    return this.http.get<Refrigerant>(this.refrigerantURL + id)
  }


  getAll(): Observable<Refrigerant[]> {

    if (!isPlatformBrowser(this.platformId)) {
      return of([]);
    }

    return this.http.get<Refrigerant[]>(this.refrigerantURL).pipe(
      catchError(err => {
        console.error('Failed loading refrigerants', err)
        return of([]);
      })
    );
  }

  getIsothermByTemp(ref_name: string, ambTemp: number): Observable<Isotherm> {
    if (!isPlatformBrowser(this.platformId)) {
      return of();
    }

    return this.http.get<Isotherm>(this.isothermURL + ref_name + "/" + ambTemp).pipe(
      catchError(err => {
        
        console.error('Failed loading isotherm', err);
        return of();
      })
    );
  }

  
  getRefrigeratorCircuit(ref_name: string, evap_temp: number, cond_temp: number, superheat: number, subcool: number, efficiency: number): Observable<RefrigerationCircuit> {
    if (!isPlatformBrowser(this.platformId)){
      return of();
    }
    if (evap_temp < cond_temp) {
      return this.http.get<RefrigerationCircuit>(this.refCircuitURL + ref_name + "/" + evap_temp + "/" + cond_temp + "/" + superheat + "/" + subcool + "/" + efficiency).pipe(
        catchError(err => {
          
          console.error('Failed loading refrigerant circuit', err);
          return of();
        })
      );
    }
    return of();
  }

}
