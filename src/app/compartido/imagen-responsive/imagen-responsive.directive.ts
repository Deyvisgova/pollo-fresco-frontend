import { Directive, HostBinding, HostListener, Input, OnChanges } from '@angular/core';

type TipoImagen = 'hero' | 'banner' | 'card' | 'thumbnail';

@Directive({
  selector: 'img[appImagenResponsive]',
  standalone: true
})
export class ImagenResponsiveDirective implements OnChanges {
  @Input() appImagenResponsive: TipoImagen = 'card';
  @Input() appImagenResponsiveSrc = '';
  @Input() imagePriority = false;

  @HostBinding('attr.src') src: string | null = null;
  @HostBinding('attr.srcset') srcset: string | null = null;
  @HostBinding('attr.sizes') sizes: string | null = null;
  @HostBinding('attr.hidden') get hidden(): string | null { return this.src ? null : ''; }
  @HostBinding('attr.loading') loading: 'eager' | 'lazy' = 'lazy';
  @HostBinding('attr.fetchpriority') fetchPriority: 'high' | 'low' = 'low';
  @HostBinding('attr.decoding') readonly decoding = 'async';
  private fallo = false;

  ngOnChanges(): void {
    this.loading = this.imagePriority ? 'eager' : 'lazy';
    this.fetchPriority = this.imagePriority ? 'high' : 'low';
    const url = this.appImagenResponsiveSrc?.trim() ?? '';
    this.fallo = false;
    if (!url) {
      this.src = null;
      this.srcset = null;
      this.sizes = null;
      return;
    }
    if (!/\/api\/pagina-publica\/multimedia\/\d+/i.test(url)) {
      this.src = url;
      this.srcset = null;
      this.sizes = null;
      return;
    }

    const configuracion = this.configuracion();
    this.src = this.agregarAncho(url, configuracion.anchos.at(-1) ?? 960);
    this.srcset = configuracion.anchos
      .map(ancho => `${this.agregarAncho(url, ancho)} ${ancho}w`)
      .join(', ');
    this.sizes = configuracion.sizes;
  }

  @HostListener('error')
  ocultarImagenFallida(): void {
    if (this.fallo) return;
    this.fallo = true;
    this.src = null;
    this.srcset = null;
    this.sizes = null;
  }

  private configuracion(): { anchos: number[]; sizes: string } {
    switch (this.appImagenResponsive) {
      case 'hero':
      case 'banner':
        return { anchos: [480, 768, 960, 1280, 1600], sizes: '100vw' };
      case 'thumbnail':
        return { anchos: [360, 480, 640], sizes: '(max-width: 680px) 100vw, 360px' };
      default:
        return { anchos: [360, 480, 640, 960], sizes: '(max-width: 680px) 100vw, (max-width: 1000px) 50vw, 34vw' };
    }
  }

  private agregarAncho(url: string, ancho: number): string {
    const separador = url.includes('?') ? '&' : '?';
    return `${url}${separador}w=${ancho}`;
  }
}
