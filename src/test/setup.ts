import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import { vi } from "vitest";

/**
 * Comme dans l'app (App.tsx), chaque rendu de test est enveloppé dans ThemeProvider, LanguageProvider et ToastProvider :
 * les pages utilisent `useTheme()`, `useLanguage()` et `useToast()`, qui exigent ces fournisseurs. Un `wrapper` passé
 * par le test est conservé, à l'intérieur.
 */
vi.mock("@testing-library/react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@testing-library/react")>();
  const React = await import("react");
  const { LanguageProvider } = await import("../contexts/LanguageContext");
  const { ToastProvider } = await import("../components/Toast");
  const { ThemeProvider } = await import("../contexts/ThemeContext");
  type RenderOptions = Parameters<typeof actual.render>[1];
  const withLanguage = (options?: RenderOptions): RenderOptions => {
    const Inner = options?.wrapper;
    const wrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(
        ThemeProvider,
        null,
        React.createElement(
          LanguageProvider,
          null,
          React.createElement(ToastProvider, null, Inner ? React.createElement(Inner, null, children) : children),
        ),
      );
    return { ...options, wrapper } as RenderOptions;
  };
  return {
    ...actual,
    render: ((ui: React.ReactElement, options?: RenderOptions) => actual.render(ui, withLanguage(options))) as typeof actual.render,
    renderHook: ((callback: (props: unknown) => unknown, options?: Record<string, unknown>) =>
      actual.renderHook(callback, withLanguage(options as RenderOptions) as never)) as typeof actual.renderHook,
  };
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.clearAllMocks();
});

// Canvas n'est pas implémenté dans JSDOM : on mock un contexte 2D minimal
// (QR codes, aperçus) pour les composants qui dessinent dans un <canvas>.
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
