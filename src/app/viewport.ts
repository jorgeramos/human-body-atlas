/** The viewport that navigation buttons act on: the media viewer when open, else the body. */
export interface ViewportControls {
  zoomBy(factor: number): void;
  fit(): void;
}

export const viewportTarget: { current: ViewportControls | null } = { current: null };
