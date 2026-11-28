import { Component, input } from '@angular/core';

@Component({
  selector: 'app-empty-state',
  template: `
    <div class="state" role="status">
      <p>{{ message() }}</p>
      <ng-content />
    </div>
  `,
  styleUrl: './state.scss',
})
export class EmptyState {
  readonly message = input.required<string>();
}
