import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AcrhoApi, AdminRunnerPage } from '../../core/api/acrho-api.service';
import { AdminRunners } from './admin-runners';

describe('AdminRunners', () => {
  const page: AdminRunnerPage = {
    content: [{ id: 1, firstName: 'Jean', lastName: 'Test', club: 'RC Test', bib: 123, anonymized: false }],
    page: 0,
    size: 20,
    totalElements: 1,
    totalPages: 1,
  };
  let api: {
    adminRunners: ReturnType<typeof vi.fn>;
    setRunnerAnonymization: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    api = {
      adminRunners: vi.fn(() => of(page)),
      setRunnerAnonymization: vi.fn(() => of(void 0)),
    };
    await TestBed.configureTestingModule({
      imports: [AdminRunners],
      providers: [
        { provide: AcrhoApi, useValue: api },
      ],
    }).compileComponents();
  });

  function create(): ComponentFixture<AdminRunners> {
    const fixture = TestBed.createComponent(AdminRunners);
    fixture.detectChanges();
    return fixture;
  }

  function buttons(fixture: ComponentFixture<AdminRunners>): HTMLButtonElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
  }

  it('loads and displays the runner list', () => {
    const fixture = create();
    expect(api.adminRunners).toHaveBeenCalledWith(0, 20, '', null);
    expect(fixture.nativeElement.textContent).toContain('Jean Test');
    expect(fixture.nativeElement.textContent).toContain('RC Test');
  });

  it('searches and filters with the page reset', async () => {
    const fixture = create();
    const input = fixture.nativeElement.querySelector('input[type=search]') as HTMLInputElement;
    input.value = 'Test';
    input.dispatchEvent(new Event('input'));
    await new Promise(resolve => setTimeout(resolve, 400));
    fixture.detectChanges();
    expect(api.adminRunners).toHaveBeenLastCalledWith(0, 20, 'Test', null);

    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    select.value = 'anonymized';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(api.adminRunners).toHaveBeenLastCalledWith(0, 20, 'Test', true);
  });

  it('asks for confirmation before anonymising and reloads', async () => {
    const fixture = create();
    const anonymiser = buttons(fixture)
      .find(button => button.textContent?.trim() === 'Anonymiser') as HTMLButtonElement;
    anonymiser.click();
    fixture.detectChanges();

    const confirm = buttons(fixture)
      .find(button => button.textContent?.trim() === 'Confirmer anonymiser') as HTMLButtonElement;
    confirm.click();
    fixture.detectChanges();

    expect(api.setRunnerAnonymization).toHaveBeenCalledWith(1, true);
    expect(api.adminRunners).toHaveBeenCalledTimes(2);
  });
});