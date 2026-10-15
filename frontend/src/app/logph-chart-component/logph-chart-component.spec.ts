import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LogphChartComponent } from './logph-chart-component';

describe('LogphChartComponent', () => {
  let component: LogphChartComponent;
  let fixture: ComponentFixture<LogphChartComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LogphChartComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(LogphChartComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
