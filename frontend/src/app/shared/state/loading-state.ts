import { Component, input } from '@angular/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

@Component({
  selector: 'app-loading-state',
  imports: [MatProgressSpinnerModule],
  template: `
    <div class="state" role="status">
      <mat-progress-spinner mode="indeterminate" diameter="40" aria-label="Chargement" />
      <p>{{ message() }}</p>
    </div>
  `,
  styleUrl: './state.scss',
})
export class LoadingState {
  readonly message = input('Chargement…');
}
