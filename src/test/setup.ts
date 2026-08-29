import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import { vi } from "vitest";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.clearAllMocks();
});

// Canvas n'est pas implémenté dans JSDOM : on mock un contexte 2D minimal
// suffisant pour les appels utilisés par FortuneWheelCanvas.
const createMock2dContext = () => {
  const noop = vi.fn();
  return {
    // méthodes utilisées
    clearRect: noop,
    fillRect: noop,
    save: noop,
    restore: noop,
    beginPath: noop,
    closePath: noop,
    arc: noop,
    fill: noop,
    stroke: noop,
    translate: noop,
    rotate: noop,
    moveTo: noop,
    lineTo: noop,
    fillText: noop,

    // propriétés utilisées
    fillStyle: "#000000",
    strokeStyle: "#000000",
    lineWidth: 1,
    shadowColor: "transparent",
    shadowBlur: 0,
    shadowOffsetY: 0,
    font: "12px sans-serif",
    textAlign: "center" as CanvasTextAlign,
    textBaseline: "middle" as CanvasTextBaseline,
  } satisfies Partial<CanvasRenderingContext2D>;
};

Object.defineProperty(window, "devicePixelRatio", {
  value: 1,
  configurable: true,
});

if (!HTMLCanvasElement.prototype.getContext) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (HTMLCanvasElement.prototype as any).getContext = () => createMock2dContext();
} else {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => createMock2dContext() as any);
}

vi.spyOn(HTMLCanvasElement.prototype, "getBoundingClientRect").mockImplementation(
  () =>
    ({
      width: 300,
      height: 300,
      top: 0,
      left: 0,
      right: 300,
      bottom: 300,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect,
);
