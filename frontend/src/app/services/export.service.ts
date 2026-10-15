import { Inject, inject, Injectable, PLATFORM_ID } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, of, tap, throwError } from 'rxjs';
import { isPlatformBrowser } from '@angular/common';
import { environment } from '../../environments/environment';


@Injectable({
    providedIn: 'root'
})
export class ExportService {

    private apiURL = environment.apiUrl;
    private exportURL = this.apiURL + '/api/export/'
    private http = inject(HttpClient)


    constructor(
        @Inject(PLATFORM_ID) private platformId: Object
    ) { }

    export_pdf(payload: any) {
        if (!isPlatformBrowser(this.platformId)) {
            return of();
        }
        return this.http.post(this.exportURL, payload, { responseType: 'blob' }).pipe(
            
            tap((blob: Blob) => {

                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'report.pdf';
                a.click();

                window.URL.revokeObjectURL(url);
            }),
            
            catchError(err => {
                console.error('Export failed:', err);

                return throwError(() => err);
            })            
        );
    }

}