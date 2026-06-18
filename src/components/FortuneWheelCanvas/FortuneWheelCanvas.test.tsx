import React from "react";
import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FortuneWheelCanvas, FortuneWheelHandle, FortuneWheelPrize } from "./FortuneWheelCanvas";

const prizes: FortuneWheelPrize[] = [
  { id: "1", name: "A", probability: 1, value: "A" },
  { id: "2", name: "B", probability: 1, value: "B" },
  { id: "3", name: "C", probability: 1, value: "C" },
];

describe("FortuneWheelCanvas", () => {
  it("passe en SLOW puis en FAST (cas nominal)", async () => {
    const ref = React.createRef<FortuneWheelHandle>();
    const onStateChange = vi.fn();

    render(<FortuneWheelCanvas ref={ref} prizes={prizes} onStateChange={onStateChange} />);

    await act(async () => {
      ref.current?.startSlow();
    });
    expect(onStateChange).toHaveBeenCalledWith("SLOW");
    expect(screen.getByText(/État : SLOW/i)).toBeInTheDocument();

    await act(async () => {
      ref.current?.startFast();
    });
    expect(onStateChange).toHaveBeenCalledWith("FAST");
    expect(screen.getByText(/État : FAST/i)).toBeInTheDocument();
  });

  it("ignore start/stop si la roue n'a pas assez de segments (cas d'erreur)", async () => {
    const ref = React.createRef<FortuneWheelHandle>();
    const onStateChange = vi.fn();
    const onSpinEnd = vi.fn();

    render(<FortuneWheelCanvas ref={ref} prizes={[prizes[0]]} onStateChange={onStateChange} onSpinEnd={onSpinEnd} />);

    await act(async () => {
      ref.current?.startFast();
      ref.current?.stop();
      ref.current?.startSlow();
    });

    expect(onStateChange).not.toHaveBeenCalled();
    expect(onSpinEnd).not.toHaveBeenCalled();
    expect(screen.getByText(/État : IDLE/i)).toBeInTheDocument();
  });

  it("stop depuis FAST déclenche un résultat et revient à IDLE (cas nominal)", async () => {
    vi.useFakeTimers();
    const now = { value: 0 };
    const perfSpy = vi.spyOn(performance, "now").mockImplementation(() => now.value);
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0); // index 0, spins=3, duration=2400ms

    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb: FrameRequestCallback) => {
      const id = window.setTimeout(() => {
        now.value += 16;
        cb(now.value);
      }, 0);
      return id as unknown as number;
    });
    const cafSpy = vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id: number) => {
      window.clearTimeout(id);
    });

    const ref = React.createRef<FortuneWheelHandle>();
    const onSpinEnd = vi.fn();
    const onStateChange = vi.fn();

    render(<FortuneWheelCanvas ref={ref} prizes={prizes} onSpinEnd={onSpinEnd} onStateChange={onStateChange} />);

    await act(async () => {
      ref.current?.startFast();
    });
    expect(ref.current?.getState()).toBe("FAST");

    await act(async () => {
      ref.current?.stop();
    });

    await act(async () => {
      // Le stop fait tourner ~2400ms => ~150 frames à 16ms
      vi.runAllTimers();
    });

    expect(onSpinEnd).toHaveBeenCalledTimes(1);
    expect(onSpinEnd.mock.calls[0][0]).toMatchObject({ index: 0, prize: expect.objectContaining({ id: "1" }) });
    expect(onStateChange).toHaveBeenLastCalledWith("IDLE");
    expect(ref.current?.getState()).toBe("IDLE");
    expect(screen.getByText(/État : IDLE/i)).toBeInTheDocument();

    rafSpy.mockRestore();
    cafSpy.mockRestore();
    perfSpy.mockRestore();
    randomSpy.mockRestore();
    vi.useRealTimers();
  });

  it("stop ne fait rien si l'état n'est pas FAST (cas d'erreur)", async () => {
    const ref = React.createRef<FortuneWheelHandle>();
    const onSpinEnd = vi.fn();

    render(<FortuneWheelCanvas ref={ref} prizes={prizes} onSpinEnd={onSpinEnd} />);

    await act(async () => {
      // Empêche la boucle RAF de tourner pendant le test
      const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 0 as any);
      ref.current?.startSlow();
      ref.current?.stop();
      rafSpy.mockRestore();
    });

    expect(ref.current?.getState()).toBe("SLOW");
    expect(onSpinEnd).not.toHaveBeenCalled();
  });

  it("accepte une couleur de texte dédiée pour le segment Perdu sans casser le rendu (cas nominal)", () => {
    render(
      <FortuneWheelCanvas
        prizes={[
          { id: "1", name: "Perdu", probability: 1, value: "Perdu", color: "#ffffff" },
          { id: "2", name: "Boisson", probability: 1, value: "Boisson", color: "#ff0000" },
        ]}
        segmentTextColor="#ffffff"
        lossSegmentTextColor="#0a0a14"
      />,
    );

    expect(screen.getByRole("img", { name: /Roue de la fortune/i })).toBeInTheDocument();
    expect(screen.getByText(/État : IDLE/i)).toBeInTheDocument();
  });
});
