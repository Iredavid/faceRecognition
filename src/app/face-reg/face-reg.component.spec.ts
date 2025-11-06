import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FaceRegComponent } from './face-reg.component';

describe('FaceRegComponent', () => {
  let component: FaceRegComponent;
  let fixture: ComponentFixture<FaceRegComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FaceRegComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FaceRegComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
