import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-start-screen',
  template: `
    <main class="start-screen">
      <h1>GeoSim</h1>
      <p>
        The war is over. As each crisis of the early Cold War arrives, you make the decision of whoever really faced it: follow
        history, or try one of the roads not taken. Every event explains why it happened, and the end of each phase compares
        your world with the real one.
      </p>
      <h2>Phase 1: {{ phaseName() }}</h2>
      @if (!ready()) {
        <p class="not-ready">No events are ready for this phase yet. Check back soon.</p>
      }
      <button type="button" class="primary" [disabled]="!ready()" (click)="start.emit()">Begin in September 1945</button>
    </main>
  `,
})
export class StartScreen {
  readonly phaseName = input.required<string>();
  readonly ready = input(true);
  readonly start = output<void>();
}
