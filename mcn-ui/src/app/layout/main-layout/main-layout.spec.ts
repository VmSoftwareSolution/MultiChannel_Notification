import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { APP_INFO } from '../../config/app-info';
import { MainLayout } from './main-layout';

describe('MainLayout', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MainLayout],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('muestra el nombre de la aplicación', async () => {
    const fixture = TestBed.createComponent(MainLayout);
    await fixture.whenStable();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h1')?.textContent).toContain(APP_INFO.name);
  });
});
