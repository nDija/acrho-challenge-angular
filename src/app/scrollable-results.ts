import { afterNextRender, DestroyRef, Directive, ElementRef, inject, signal } from '@angular/core';

@Directive({
  selector: '[appScrollableResults]',
  host: { '[attr.tabindex]': 'hasOverflow() ? 0 : null' },
})
export class ScrollableResults {
  protected readonly hasOverflow = signal(false);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      const region = this.element.nativeElement;
      const observer = new ResizeObserver(() => {
        this.hasOverflow.set(region.scrollWidth > region.clientWidth);
      });
      observer.observe(region);
      if (region.firstElementChild) observer.observe(region.firstElementChild);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });
  }
}
