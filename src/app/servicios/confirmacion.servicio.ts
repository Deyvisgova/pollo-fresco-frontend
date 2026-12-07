import { Injectable, signal } from '@angular/core';

export interface ConfirmacionOpciones {
  titulo?: string;
  mensaje: string;
  detalle?: string;
  textoConfirmar?: string;
  textoCancelar?: string;
  tipo?: 'peligro' | 'advertencia' | 'normal';
  icono?: string;
  campoTexto?: ConfirmacionCampoTexto;
}

export interface ConfirmacionCampoTexto {
  etiqueta: string;
  placeholder?: string;
  requerido?: boolean;
  maxLength?: number;
  valorInicial?: string;
}

export interface ConfirmacionActiva extends Required<Omit<ConfirmacionOpciones, 'detalle' | 'campoTexto'>> {
  detalle: string;
  campoTexto: ConfirmacionCampoTexto | null;
  resolver: (valor: boolean | string | null) => void;
}

@Injectable({ providedIn: 'root' })
export class ConfirmacionServicio {
  private readonly dialogoSignal = signal<ConfirmacionActiva | null>(null);
  private readonly textoSignal = signal('');
  readonly dialogo = this.dialogoSignal.asReadonly();
  readonly texto = this.textoSignal.asReadonly();

  confirmar(opciones: ConfirmacionOpciones): Promise<boolean> {
    return new Promise((resolver) => {
      this.abrir(opciones, (valor) => resolver(valor === true));
    });
  }

  solicitarTexto(opciones: ConfirmacionOpciones & { campoTexto: ConfirmacionCampoTexto }): Promise<string | null> {
    return new Promise((resolver) => {
      this.abrir(opciones, (valor) => resolver(typeof valor === 'string' ? valor : null));
    });
  }

  actualizarTexto(valor: string): void {
    const maxLength = this.dialogoSignal()?.campoTexto?.maxLength ?? 500;
    this.textoSignal.set(valor.slice(0, maxLength));
  }

  aceptar(): void {
    const dialogo = this.dialogoSignal();
    if (!dialogo) {
      return;
    }

    if (dialogo.campoTexto) {
      const texto = this.textoSignal().trim();
      if (dialogo.campoTexto.requerido && !texto) {
        return;
      }
      this.resolver(texto);
      return;
    }

    this.resolver(true);
  }

  cancelar(): void {
    this.resolver(false);
  }

  private abrir(opciones: ConfirmacionOpciones, resolver: ConfirmacionActiva['resolver']): void {
    const anterior = this.dialogoSignal();
    if (anterior) {
      anterior.resolver(anterior.campoTexto ? null : false);
    }

    const tipo = opciones.tipo ?? 'normal';
    this.textoSignal.set(opciones.campoTexto?.valorInicial ?? '');
    this.dialogoSignal.set({
      titulo: opciones.titulo ?? 'Confirmar acción',
      mensaje: opciones.mensaje,
      detalle: opciones.detalle ?? '',
      textoConfirmar: opciones.textoConfirmar ?? 'Confirmar',
      textoCancelar: opciones.textoCancelar ?? 'Cancelar',
      tipo,
      icono: opciones.icono ?? (tipo === 'peligro' ? 'trash-2' : tipo === 'advertencia' ? 'circle-alert' : 'check'),
      campoTexto: opciones.campoTexto ?? null,
      resolver
    });
  }

  private resolver(valor: boolean | string | null): void {
    const dialogo = this.dialogoSignal();
    if (!dialogo) {
      return;
    }

    this.dialogoSignal.set(null);
    this.textoSignal.set('');
    dialogo.resolver(valor);
  }
}
