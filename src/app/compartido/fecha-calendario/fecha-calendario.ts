import { CommonModule } from '@angular/common';
import { ConnectedPosition, OverlayModule } from '@angular/cdk/overlay';
import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  Input,
  booleanAttribute,
  forwardRef,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { IconoLucideComponent } from '../icono-lucide/icono-lucide';

interface DiaCalendario {
  fecha: string;
  numero: number;
  mesActual: boolean;
}

@Component({
  selector: 'app-fecha-calendario',
  standalone: true,
  imports: [CommonModule, OverlayModule, IconoLucideComponent],
  templateUrl: './fecha-calendario.html',
  styleUrl: './fecha-calendario.css',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => FechaCalendarioComponent),
    multi: true,
  }],
})
export class FechaCalendarioComponent implements ControlValueAccessor {
  @Input() placeholder = 'dd/mm/aaaa';
  @Input() min = '';
  @Input() max = '';
  @Input({ transform: booleanAttribute }) disabled = false;
  @Input({ transform: booleanAttribute }) readonly = false;

  valor = '';
  abierto = false;
  calendarioVista = this.fechaAFecha(this.hoyLima());
  readonly posicionesPopover: ConnectedPosition[] = [
    { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 6 },
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 6 },
    { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -6 },
    { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -6 },
  ];
  private deshabilitadoPorFormulario = false;
  private alCambiar: (valor: string) => void = () => undefined;
  private alTocar: () => void = () => undefined;

  get estaDeshabilitado(): boolean {
    return this.disabled || this.deshabilitadoPorFormulario;
  }

  get fechaMostrada(): string {
    if (!this.valor) return this.placeholder;
    const [anio, mes, dia] = this.valor.split('-');
    return anio && mes && dia ? `${dia}/${mes}/${anio}` : this.placeholder;
  }

  get calendarioTitulo(): string {
    return new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric' })
      .format(this.calendarioVista);
  }

  get diasCalendario(): DiaCalendario[] {
    const anio = this.calendarioVista.getFullYear();
    const mes = this.calendarioVista.getMonth();
    const primero = new Date(anio, mes, 1, 12);
    const desplazamiento = (primero.getDay() + 6) % 7;
    const inicio = new Date(anio, mes, 1 - desplazamiento, 12);

    return Array.from({ length: 42 }, (_, indice) => {
      const dia = new Date(inicio);
      dia.setDate(inicio.getDate() + indice);
      return {
        fecha: this.fechaATexto(dia),
        numero: dia.getDate(),
        mesActual: dia.getMonth() === mes,
      };
    });
  }

  alternar(): void {
    if (this.estaDeshabilitado || this.readonly) return;
    if (!this.abierto) {
      this.calendarioVista = this.fechaAFecha(this.valor || this.hoyLima());
    }
    this.abierto = !this.abierto;
    this.alTocar();
  }

  cambiarMes(delta: number): void {
    this.calendarioVista = new Date(
      this.calendarioVista.getFullYear(),
      this.calendarioVista.getMonth() + delta,
      1,
      12,
    );
  }

  seleccionar(fecha: string): void {
    if (this.fechaFueraDeRango(fecha)) return;
    this.valor = fecha;
    this.calendarioVista = this.fechaAFecha(fecha);
    this.abierto = false;
    this.alCambiar(fecha);
    this.alTocar();
  }

  esHoy(fecha: string): boolean {
    return fecha === this.hoyLima();
  }

  fechaFueraDeRango(fecha: string): boolean {
    return Boolean((this.min && fecha < this.min) || (this.max && fecha > this.max));
  }

  writeValue(valor: string | null | undefined): void {
    this.valor = typeof valor === 'string' ? valor.slice(0, 10) : '';
    if (this.valor) this.calendarioVista = this.fechaAFecha(this.valor);
  }

  registerOnChange(fn: (valor: string) => void): void {
    this.alCambiar = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.alTocar = fn;
  }

  setDisabledState(deshabilitado: boolean): void {
    this.deshabilitadoPorFormulario = deshabilitado;
    if (deshabilitado) this.abierto = false;
  }

  cerrarPopover(): void {
    this.abierto = false;
  }

  @HostListener('document:keydown.escape')
  cerrarConEscape(): void {
    this.abierto = false;
  }

  private fechaAFecha(fecha: string): Date {
    const [anio, mes, dia] = fecha.split('-').map(Number);
    return new Date(anio, (mes || 1) - 1, dia || 1, 12);
  }

  private fechaATexto(fecha: Date): string {
    return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
  }

  private hoyLima(): string {
    const partes = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const valor = (tipo: Intl.DateTimeFormatPartTypes) => partes.find(parte => parte.type === tipo)?.value ?? '';
    return `${valor('year')}-${valor('month')}-${valor('day')}`;
  }
}
