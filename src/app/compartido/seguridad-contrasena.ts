export interface EstadoSeguridadContrasena {
  longitud: boolean;
  mayuscula: boolean;
  minuscula: boolean;
  numero: boolean;
  simbolo: boolean;
}

export function evaluarSeguridadContrasena(valor: string): EstadoSeguridadContrasena {
  return {
    longitud: valor.length >= 8 && valor.length <= 128,
    mayuscula: /[A-Z]/.test(valor),
    minuscula: /[a-z]/.test(valor),
    numero: /\d/.test(valor),
    simbolo: /[^A-Za-z0-9\s]/.test(valor)
  };
}

export function contrasenaEsSegura(valor: string): boolean {
  return Object.values(evaluarSeguridadContrasena(valor)).every(Boolean);
}
