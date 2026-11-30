
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-privado-clientes',
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: './clientes.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './clientes.css'
})
export class PrivadoClientes {}
