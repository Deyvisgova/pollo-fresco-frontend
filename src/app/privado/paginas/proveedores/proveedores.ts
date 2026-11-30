
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { SesionServicio } from '../../../servicios/sesion.servicio';
import { IconoLucideComponent } from '../../../compartido/icono-lucide/icono-lucide';

@Component({
  selector: 'app-privado-proveedores',
  // Componente informativo para la seccion de proveedores.
  standalone: true,
  imports: [RouterModule, IconoLucideComponent],
  templateUrl: './proveedores.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './proveedores.css'
})
export class PrivadoProveedores implements OnInit {
  constructor(
    private readonly router: Router,
    private readonly sesionServicio: SesionServicio
  ) {}

  ngOnInit(): void {
    if (this.esVendedor && !this.router.url.includes('/privado/proveedores/registros')) {
      void this.router.navigate(['/privado/proveedores/registros']);
    }
  }

  get esVendedor(): boolean {
    return this.sesionServicio.usuarioEsRol('vendedor');
  }
}
