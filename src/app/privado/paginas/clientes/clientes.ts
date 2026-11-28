
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-privado-clientes',
  // Componente informativo para la seccion de clientes.
  standalone: true,
  imports: [RouterModule],
  templateUrl: './clientes.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './clientes.css'
})
export class PrivadoClientes {}
