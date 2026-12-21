import { Component, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { SelectBonitoDirective } from './select-bonito.directive';

@Component({
  standalone: true,
  imports: [FormsModule, SelectBonitoDirective],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <select [(ngModel)]="valor">
      <option value="factura">Factura</option>
      <option value="boleta">Boleta</option>
    </select>
  `
})
class ComponentePrueba {
  valor = 'factura';
}

describe('SelectBonitoDirective', () => {
  let fixture: ComponentFixture<ComponentePrueba>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ComponentePrueba] }).compileComponents();
    fixture = TestBed.createComponent(ComponentePrueba);
    fixture.detectChanges();
  });

  afterEach(() => {
    document.body.classList.remove('tema-privado-oscuro');
    document.querySelectorAll('.select-bonito__menu').forEach((menu) => menu.remove());
  });

  it('muestra las opciones y conserva el enlace con ngModel', async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    const trigger = fixture.nativeElement.querySelector('.select-bonito__trigger') as HTMLButtonElement;
    expect(trigger.textContent?.trim()).toBe('Factura');

    trigger.click();
    const opciones = Array.from(document.querySelectorAll<HTMLButtonElement>('.select-bonito__opcion'));
    expect(opciones.length).toBe(2);
    opciones[1].click();
    fixture.detectChanges();

    expect(fixture.componentInstance.valor).toBe('boleta');
    expect(trigger.textContent?.trim()).toBe('Boleta');
  });

  it('refleja cambios realizados desde el componente', async () => {
    await fixture.whenStable();
    fixture.componentInstance.valor = 'boleta';
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const trigger = fixture.nativeElement.querySelector('.select-bonito__trigger') as HTMLButtonElement;
    expect(trigger.textContent?.trim()).toBe('Boleta');
  });

  it('permite desplazar el menu sin cerrarlo', async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    const trigger = fixture.nativeElement.querySelector('.select-bonito__trigger') as HTMLButtonElement;
    trigger.click();
    const menu = document.querySelector('.select-bonito__menu') as HTMLDivElement;

    menu.dispatchEvent(new Event('scroll'));

    expect(menu.classList.contains('select-bonito__menu--abierto')).toBe(true);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
  });

  it('aplica el tema oscuro al menu que se monta en document.body', async () => {
    document.body.classList.add('tema-privado-oscuro');
    await fixture.whenStable();
    fixture.detectChanges();
    const trigger = fixture.nativeElement.querySelector('.select-bonito__trigger') as HTMLButtonElement;

    trigger.click();
    const menu = document.querySelector('.select-bonito__menu') as HTMLDivElement;

    expect(menu.classList.contains('select-bonito__menu--oscuro')).toBe(true);
  });
});
