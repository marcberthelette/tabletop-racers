// The finish confetti (spec 07-09): spinning rectangles on a canvas of their own, over the table
// and under the page's panels. A second small canvas, not the scene's: the scene is drawn only
// when it changes, and falling pieces must not make it redraw every frame.
import { piecePose } from "../game/confetti.js?v=72347ac";

/** @param {HTMLElement} host the element the scene's canvas is in */
export function createConfetti(host) {
  // Made at the first burst, so a page that never finishes a race has one canvas only.
  /** @type {HTMLCanvasElement | null} */
  let canvas = null;
  /** @type {CanvasRenderingContext2D | null} */
  let context = null;
  /** @type {import("../game/confetti.js?v=72347ac").Piece[]} */
  let pieces = [];
  let shown = 0;
  let drawnSize = "";

  return {
    /**
     * Draw the burst `seconds` into its fall, or nothing for null.
     * @param {import("../game/confetti.js?v=72347ac").Piece[] | null} burst the pieces, when they change
     * @param {number | null} seconds
     */
    draw(burst, seconds) {
      if (burst) pieces = burst;
      if (canvas === null || context === null) {
        if (burst === null) return;
        canvas = document.createElement("canvas");
        canvas.setAttribute("aria-hidden", "true");
        canvas.style.cssText = "position:absolute;inset:0;pointer-events:none";
        host.appendChild(canvas);
        context = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d"));
      }
      const { width, height } = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio, 2);
      const size = `${width}x${height}x${ratio}`;
      if (size !== drawnSize) {
        drawnSize = size;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      shown = 0;
      if (seconds === null) return;
      context.scale(ratio, ratio);
      for (const piece of pieces) {
        const at = piecePose(piece, seconds);
        if (!at) continue;
        shown += 1;
        context.save();
        context.globalAlpha = at.alpha;
        context.translate(at.x * width, at.y * height);
        context.rotate(at.rotation);
        context.fillStyle = `#${piece.colour.toString(16).padStart(6, "0")}`;
        context.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h);
        context.restore();
      }
    },

    /** How many pieces the last draw showed: the browser tests read it. */
    shown: () => shown,
  };
}
