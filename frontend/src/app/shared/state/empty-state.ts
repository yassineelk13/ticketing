import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-empty-state',
  imports: [MatIconModule],
  template: `
    <div class="state" role="status">
      <mat-icon class="state-icon" aria-hidden="true">{{ icon() }}</mat-icon>
      <p>{{ message() }}</p>
      <ng-content />
    </div>
  `,
  styleUrl: './state.scss',
})
export class EmptyState {
  readonly message = input.required<string>();
  readonly icon = input('inbox');
}
