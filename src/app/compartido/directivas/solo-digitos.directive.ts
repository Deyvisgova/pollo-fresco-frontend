import { Directive, HostListener } from '@angular/core';

@Directive({ selector: 'input[inputmode="numeric"]', standalone: true })
export class SoloDigitosDirective {
  @HostListener('input', ['$event'])
  normalizar(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const limpio = input.value.replace(/\D/g, '');
    if (input.value === limpio) return;

    input.value = limpio;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
}
