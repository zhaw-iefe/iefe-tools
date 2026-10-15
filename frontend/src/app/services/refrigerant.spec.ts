import { TestBed } from '@angular/core/testing';

import { RefrigerantService } from './refrigerant.service';

describe('Refrigerant', () => {
  let service: RefrigerantService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(RefrigerantService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
