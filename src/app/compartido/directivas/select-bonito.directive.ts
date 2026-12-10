import { AfterViewChecked, AfterViewInit, Directive, DoCheck, ElementRef, OnDestroy, Renderer2 } from '@angular/core';

@Directive({
  selector: 'select:not([multiple])',
  standalone: true
})
export class SelectBonitoDirective implements AfterViewInit, AfterViewChecked, DoCheck, OnDestroy {
  private readonly select: HTMLSelectElement;
  private wrapper?: HTMLDivElement;
  private trigger?: HTMLButtonElement;
  private menu?: HTMLDivElement;
  private observer?: MutationObserver;
  private abierto = false;
  private valorAnterior = '';
  private deshabilitadoAnterior = false;
  private cantidadOpcionesAnterior = -1;

  private readonly alCambiar = () => this.sincronizar();
  private readonly alRedimensionar = () => this.abierto && this.posicionarMenu();
  private readonly alDesplazar = (event: Event) => {
    const objetivo = event.target as Node | null;
    // El menu vive directamente en document.body. Su propio scroll tambien
    // llega al listener global en fase de captura y no debe cerrar la lista.
    if (objetivo && (objetivo === this.menu || this.menu?.contains(objetivo))) return;
    this.cerrar();
  };
  private readonly alAbrirOtroSelect = (event: Event) => {
    if ((event as CustomEvent).detail !== this) this.cerrar();
  };
  private readonly alSolicitarCierre = () => this.cerrar();
  private readonly alPulsarDocumento = (event: MouseEvent) => {
    const objetivo = event.target as Node | null;
    if (objetivo && !this.wrapper?.contains(objetivo) && !this.menu?.contains(objetivo)) {
      this.cerrar();
    }
  };
  private readonly alPulsarNativo = (event: MouseEvent) => {
    if (!this.trigger) return;
    event.preventDefault();
    this.alternar();
  };

  constructor(
    elementRef: ElementRef<HTMLSelectElement>,
    private readonly renderer: Renderer2
  ) {
    this.select = elementRef.nativeElement;
  }

  ngAfterViewInit(): void {
    this.inicializar();
  }

  ngDoCheck(): void {
    if (!this.trigger) return;
    if (
      this.valorAnterior !== this.select.value ||
      this.deshabilitadoAnterior !== this.select.disabled ||
      this.cantidadOpcionesAnterior !== this.select.options.length
    ) {
      this.sincronizar();
    }
  }

  ngAfterViewChecked(): void {
    // NgModel escribe el valor durante el mismo ciclo de deteccion. Se sincroniza
    // al finalizar para que el boton siempre muestre la opcion realmente activa.
    if (this.select.value !== this.valorAnterior || this.select.disabled !== this.deshabilitadoAnterior) {
      this.sincronizar();
    }
  }

  ngOnDestroy(): void {
    this.select.removeEventListener('change', this.alCambiar);
    this.select.removeEventListener('mousedown', this.alPulsarNativo);
    window.removeEventListener('resize', this.alRedimensionar);
    window.removeEventListener('scroll', this.alDesplazar, true);
    document.removeEventListener('mousedown', this.alPulsarDocumento);
    document.removeEventListener('select-bonito-abierto', this.alAbrirOtroSelect);
    document.removeEventListener('select-bonito-cerrar', this.alSolicitarCierre);
    this.observer?.disconnect();
    this.menu?.remove();
  }

  private inicializar(): void {
    if (this.select.dataset['selectBonito'] === 'true' || !this.select.parentNode) {
      return;
    }

    this.select.dataset['selectBonito'] = 'true';
    const wrapper = this.renderer.createElement('div') as HTMLDivElement;
    const trigger = this.renderer.createElement('button') as HTMLButtonElement;

    wrapper.className = 'select-bonito';
    trigger.type = 'button';
    trigger.className = 'select-bonito__trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');

    this.select.parentNode.insertBefore(wrapper, this.select);
    wrapper.appendChild(this.select);
    wrapper.appendChild(trigger);
    this.select.classList.add('select-bonito__native');
    this.renderer.setStyle(this.select, 'position', 'absolute');
    this.renderer.setStyle(this.select, 'width', '1px');
    this.renderer.setStyle(this.select, 'height', '1px');
    this.renderer.setStyle(this.select, 'margin', '-1px');
    this.renderer.setStyle(this.select, 'padding', '0');
    this.renderer.setStyle(this.select, 'overflow', 'hidden');
    this.renderer.setStyle(this.select, 'clip', 'rect(0 0 0 0)');
    this.renderer.setStyle(this.select, 'clip-path', 'inset(50%)');
    this.renderer.setStyle(this.select, 'white-space', 'nowrap');
    this.renderer.setStyle(this.select, 'border', '0');
    this.renderer.setStyle(this.select, 'opacity', '0');
    this.renderer.setStyle(this.select, 'pointer-events', 'none');
    this.wrapper = wrapper;
    this.trigger = trigger;

    trigger.addEventListener('click', () => this.alternar());
    trigger.addEventListener('keydown', (event) => this.tecladoTrigger(event));
    this.select.addEventListener('change', this.alCambiar);
    this.select.addEventListener('mousedown', this.alPulsarNativo);
    window.addEventListener('resize', this.alRedimensionar);
    window.addEventListener('scroll', this.alDesplazar, true);
    document.addEventListener('mousedown', this.alPulsarDocumento);
    document.addEventListener('select-bonito-abierto', this.alAbrirOtroSelect);
    document.addEventListener('select-bonito-cerrar', this.alSolicitarCierre);

    this.observer = new MutationObserver(() => this.sincronizar());
    this.observer.observe(this.select, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['disabled', 'selected', 'label']
    });
    this.sincronizar();
  }

  private sincronizar(): void {
    if (!this.trigger) return;
    const opcion = this.select.selectedOptions.item(0);
    this.trigger.textContent = opcion?.textContent?.trim() || 'Selecciona una opción';
    this.trigger.disabled = this.select.disabled;
    this.valorAnterior = this.select.value;
    this.deshabilitadoAnterior = this.select.disabled;
    this.cantidadOpcionesAnterior = this.select.options.length;
    this.trigger.setAttribute('aria-label', this.select.getAttribute('aria-label') || this.trigger.textContent);
    if (this.abierto) this.construirOpciones();
  }

  private alternar(): void {
    if (this.select.disabled) return;
    this.abierto ? this.cerrar() : this.abrir();
  }

  private abrir(): void {
    if (!this.trigger) return;
    document.dispatchEvent(new CustomEvent('select-bonito-abierto', { detail: this }));
    this.construirOpciones();
    this.posicionarMenu();
    this.menu?.classList.add('select-bonito__menu--abierto');
    this.trigger.classList.add('select-bonito__trigger--abierto');
    this.trigger.setAttribute('aria-expanded', 'true');
    this.abierto = true;
  }

  private cerrar(): void {
    if (!this.abierto) return;
    this.menu?.classList.remove('select-bonito__menu--abierto');
    this.trigger?.classList.remove('select-bonito__trigger--abierto');
    this.trigger?.setAttribute('aria-expanded', 'false');
    this.abierto = false;
  }

  private construirOpciones(): void {
    if (!this.menu) {
      this.menu = document.createElement('div');
      this.menu.className = 'select-bonito__menu';
      this.menu.setAttribute('role', 'listbox');
      document.body.appendChild(this.menu);
    }

    this.menu.replaceChildren();
    this.menu.classList.toggle(
      'select-bonito__menu--oscuro',
      !!this.select.closest('#panel-privado[data-tema="oscuro"]') ||
        document.body.classList.contains('tema-privado-oscuro')
    );

    let grupoAnterior = '';
    Array.from(this.select.options).forEach((opcion, indice) => {
      const grupo = opcion.parentElement instanceof HTMLOptGroupElement
        ? opcion.parentElement.label
        : '';
      if (grupo && grupo !== grupoAnterior) {
        const etiqueta = document.createElement('div');
        etiqueta.className = 'select-bonito__grupo';
        etiqueta.textContent = grupo;
        this.menu?.appendChild(etiqueta);
        grupoAnterior = grupo;
      }

      const boton = document.createElement('button');
      boton.type = 'button';
      boton.className = 'select-bonito__opcion';
      boton.textContent = opcion.textContent?.trim() || opcion.value;
      boton.disabled = opcion.disabled || !!opcion.parentElement?.closest('optgroup[disabled]');
      boton.dataset['indice'] = String(indice);
      boton.setAttribute('role', 'option');
      boton.setAttribute('aria-selected', String(opcion.selected));
      if (opcion.selected) boton.classList.add('select-bonito__opcion--seleccionada');
      boton.addEventListener('click', () => this.seleccionar(indice));
      boton.addEventListener('keydown', (event) => this.tecladoOpcion(event));
      this.menu?.appendChild(boton);
    });
  }

  private seleccionar(indice: number): void {
    const opcion = this.select.options.item(indice);
    if (!opcion || opcion.disabled) return;
    this.select.value = opcion.value;
    this.select.dispatchEvent(new Event('change', { bubbles: true }));
    this.sincronizar();
    this.cerrar();
    this.trigger?.focus();
  }

  private posicionarMenu(): void {
    if (!this.trigger || !this.menu) return;
    const rect = this.trigger.getBoundingClientRect();
    const margen = 8;
    const anchoDisponible = Math.max(0, window.innerWidth - margen * 2);
    const ancho = Math.min(Math.max(rect.width, 200), anchoDisponible);
    const izquierda = Math.min(
      Math.max(margen, rect.left),
      window.innerWidth - ancho - margen,
    );
    const espacioAbajo = window.innerHeight - rect.bottom;
    const espacioArriba = rect.top;
    const abrirAbajo = espacioAbajo >= 190 || espacioArriba < espacioAbajo;
    const espacioDisponible = abrirAbajo ? espacioAbajo : espacioArriba;
    const maximo = Math.min(320, Math.max(120, espacioDisponible - 12));
    this.menu.style.position = 'fixed';
    this.menu.style.left = `${izquierda}px`;
    this.menu.style.width = `${ancho}px`;
    this.menu.style.maxHeight = `${maximo}px`;
    if (abrirAbajo) {
      this.menu.style.top = `${rect.bottom + 6}px`;
      this.menu.style.bottom = 'auto';
    } else {
      this.menu.style.top = 'auto';
      this.menu.style.bottom = `${window.innerHeight - rect.top + 6}px`;
    }
  }

  private tecladoTrigger(event: KeyboardEvent): void {
    if (!['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    if (!this.abierto) this.abrir();
    const opciones = this.opcionesActivas();
    const seleccionada = opciones.find((item) => item.getAttribute('aria-selected') === 'true');
    (seleccionada || opciones[0])?.focus();
  }

  private tecladoOpcion(event: KeyboardEvent): void {
    const opciones = this.opcionesActivas();
    const actual = opciones.indexOf(event.currentTarget as HTMLButtonElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      this.cerrar();
      this.trigger?.focus();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      (event.currentTarget as HTMLButtonElement).click();
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const desplazamiento = event.key === 'ArrowDown' ? 1 : -1;
      opciones[(actual + desplazamiento + opciones.length) % opciones.length]?.focus();
    }
  }

  private opcionesActivas(): HTMLButtonElement[] {
    return Array.from(this.menu?.querySelectorAll<HTMLButtonElement>('.select-bonito__opcion:not(:disabled)') ?? []);
  }
}
