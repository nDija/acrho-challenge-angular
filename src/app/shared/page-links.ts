import { Component, computed, input } from '@angular/core';
import { pagePath } from '../public-path';

// Native links remain usable before hydration and alongside the Material controls.
@Component({
  selector: 'app-page-links',
  template: `
    @if (pages().length) {
      <nav [attr.aria-label]="label()">
        @for (i of pages(); track i) {
          @if ($index && i > pages()[$index - 1] + 1) { <span aria-hidden="true">…</span> }
          <a [href]="path(base(), i)" [attr.aria-current]="i === index() ? 'page' : null"
             [attr.rel]="i === index() - 1 ? 'prev' : i === index() + 1 ? 'next' : null">{{ i + 1 }}</a>
        }
      </nav>
    }
  `,
  styles: `
    nav { display:flex; flex-wrap:wrap; justify-content:center; align-items:center; gap:4px; margin-top:1rem }
    a { display:grid; place-items:center; min-width:36px; min-height:36px; border-radius:9px;
        color:var(--acrho-heading); font-weight:700; text-decoration:none }
    a:hover { background:var(--acrho-soft) }
    a[aria-current] { background:var(--acrho-heading); color:white }
  `,
})
export class PageLinks {
  readonly base = input.required<string>();
  readonly label = input.required<string>();
  readonly index = input.required<number>();
  readonly total = input.required<number>();
  protected readonly path = pagePath;
  protected readonly pages = computed(() => {
    const last = Math.ceil(this.total() / 20) - 1;
    if (last < 1) return [];
    const i = this.index();
    return [...new Set([0, i - 2, i - 1, i, i + 1, i + 2, last])].filter(n => n >= 0 && n <= last);
  });
}
