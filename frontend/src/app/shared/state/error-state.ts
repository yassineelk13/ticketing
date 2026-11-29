import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

/** An error message with an optional retry button; extra actions can be projected inside. */
@Component({
  selector: 'app-error-state',
  imports: [MatButtonModule, MatIconModule],
  template: `
    <div class="state" role="alert">
      <mat-icon class="state-icon state-icon--error" aria-hidden="true">error_outline</mat-icon>
      <p>{{ message() }}</p>
      @if (retryable()) {
        <button mat-flat-button type="button" class="retry" (click)="retry.emit()">
          {{ retryLabel() }}
        </button>
      }
      <ng-content />
    </div>
  `,
  styleUrl: './state.scss',
})
export class ErrorState {
  readonly message = input.required<string>();
  readonly retryable = input(true);
  readonly retryLabel = input('Réessayer');
  readonly retry = output<void>();
}
