import { Component, ElementRef, EventEmitter, Input, Output, inject } from '@angular/core';

@Component({
  selector: 'app-paginacion-lista',
  standalone: true,
  template: `
    @if (total > 15) {
      <nav class="paginacion" aria-label="Paginación de registros">
        <span aria-live="polite">{{ inicio + 1 }}–{{ fin }} de {{ total }} registros</span>
        <div class="controles">
          <label>Por página
            <select [value]="tamano" (change)="cambiarTamano($event)">
              <option [value]="15">15</option>
              <option [value]="30">30</option>
              <option [value]="50">50</option>
            </select>
          </label>
          <button type="button" (click)="ir(1)" [disabled]="pagina === 1" aria-label="Primera página">«</button>
          <button type="button" (click)="ir(pagina - 1)" [disabled]="pagina === 1">Anterior</button>
          <span class="numero">{{ pagina }} / {{ paginas }}</span>
          <button type="button" (click)="ir(pagina + 1)" [disabled]="pagina === paginas">Siguiente</button>
          <button type="button" (click)="ir(paginas)" [disabled]="pagina === paginas" aria-label="Última página">»</button>
        </div>
      </nav>
    }
  `,
  styles: [`
    :host { display:block; grid-column:1 / -1; min-width:0; }
    .paginacion { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; padding:12px 2px; color:var(--ui-text-muted, #526277); font-size:.85rem; }
    .controles, label { display:flex; flex-wrap:wrap; align-items:center; gap:6px; }
    button, select { min-height:34px; padding:5px 9px; border:1px solid var(--ui-border, #cbd5e1); border-radius:8px; background:var(--ui-dashboard-panel, #fff); color:var(--ui-text, #17233b); font:inherit; }
    button { cursor:pointer; font-weight:650; }
    button:disabled { opacity:.45; cursor:default; }
    button:focus-visible, select:focus-visible { outline:2px solid var(--ui-accent, #087f5b); outline-offset:2px; }
    .numero { padding:0 4px; font-variant-numeric:tabular-nums; }
    @media print { :host { display:none; } }
  `]
})
export class PaginacionListaComponent {
  private readonly host = inject(ElementRef<HTMLElement>);
  private cantidad = 0;
  private paginaLocal = 1;
  private tamanoLocal = 15;
  @Input() remota = false;
  @Input() paginaServidor = 1;
  @Input() tamanoServidor = 15;
  @Output() cambioPagina = new EventEmitter<{ pagina: number; tamano: number }>();

  get pagina(): number { return this.remota ? this.paginaServidor : this.paginaLocal; }
  get tamano(): number { return this.remota ? this.tamanoServidor : this.tamanoLocal; }

  @Input() set total(valor: number) {
    const nuevo = Math.max(0, Number(valor) || 0);
    if (nuevo !== this.cantidad) this.paginaLocal = 1;
    this.cantidad = nuevo;
  }
  get total(): number { return this.cantidad; }
  get paginas(): number { return Math.max(1, Math.ceil(this.total / this.tamano)); }
  get inicio(): number { return (this.pagina - 1) * this.tamano; }
  get fin(): number { return Math.min(this.inicio + this.tamano, this.total); }

  elementos<T>(lista: readonly T[] | null | undefined): readonly T[] {
    if (this.remota) return lista ?? [];
    return (lista ?? []).slice(this.inicio, this.inicio + this.tamano);
  }

  ir(pagina: number): void {
    const destino = Math.max(1, Math.min(pagina, this.paginas));
    if (this.remota) this.cambioPagina.emit({ pagina: destino, tamano: this.tamano });
    else {
      this.paginaLocal = destino;
      this.cambioPagina.emit({ pagina: destino, tamano: this.tamano });
    }
    const contenedor = this.host.nativeElement.parentElement;
    if (contenedor && contenedor.getBoundingClientRect().top < 0) {
      contenedor.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }

  cambiarTamano(evento: Event): void {
    const valor = Number((evento.target as HTMLSelectElement).value);
    if ([15, 30, 50].includes(valor)) {
      if (this.remota) this.cambioPagina.emit({ pagina: 1, tamano: valor });
      else {
        this.tamanoLocal = valor;
        this.paginaLocal = 1;
        this.cambioPagina.emit({ pagina: 1, tamano: valor });
      }
    }
  }
}
