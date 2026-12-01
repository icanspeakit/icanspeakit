// „Vokabeln vom Foto“: "Crop" – a frame on the picked picture, cut in the browser before
// anything is uploaded (port of deutschacademy e0e7cac5: teachers upload the whole screen and
// cannot clip a screenshot). Optional: the photo route leaves a screenshot's bars out by itself
// (bildschirm.js); this is for the book page around the list, or a second list on the page.
// Texts in English like the rest of the teacher tools.
//
// Drag anywhere on the picture to draw a new frame, or pull a corner. Pointer events, so the
// same code serves mouse, pen and finger; the picture does not scroll while a finger draws
// (touch-action: none). Arrow keys move the focused corner. Frame and corners are placed with
// inline styles: physical left/top of the picture, which an RTL interface must not mirror.
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const MIN = 0.06; // smallest frame, as a share of the picture's side

/**
 * The frame as shares of the picture (0–1) → the cut picture as a JPEG file.
 * @param {File} file  @param {{ x: number, y: number, w: number, h: number }} rect
 */
export async function cropFile(file, rect) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const sx = Math.round(clamp(rect.x) * bitmap.width);
  const sy = Math.round(clamp(rect.y) * bitmap.height);
  const sw = Math.max(1, Math.min(bitmap.width - sx, Math.round(rect.w * bitmap.width)));
  const sh = Math.max(1, Math.min(bitmap.height - sy, Math.round(rect.h * bitmap.height)));
  const canvas = document.createElement("canvas");
  canvas.width = sw;
  canvas.height = sh;
  canvas.getContext("2d").drawImage(bitmap, sx, sy, sw, sh, 0, 0, sw, sh);
  bitmap.close?.();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) throw new Error("crop");
  return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}-crop.jpg`, { type: "image/jpeg" });
}

/**
 * Opens the frame dialog on a picture.
 * @param {File} file  the picture as it was picked (never an earlier cut of it)
 * @param {{ x: number, y: number, w: number, h: number } | null} [start]  the frame chosen last time
 * @returns {Promise<{ file: File, rect: object } | { file: null, rect: null } | undefined>}
 *   the cut picture · "Whole picture" (file: null) · undefined when the dialog was closed
 */
export function openCrop(file, start = null) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const dlg = document.createElement("dialog");
    dlg.className = "vf-crop";
    dlg.setAttribute("aria-labelledby", "vf-crop-title");
    dlg.innerHTML = `
      <h2 id="vf-crop-title" class="vf-crop-title">Crop the picture</h2>
      <p class="vf-crop-hint">Draw a frame around the word list. Only what is inside the frame is read.</p>
      <div class="vf-crop-stage" data-stage>
        <img src="${esc(url)}" alt="${esc(file.name)}" draggable="false" />
        <div class="vf-crop-frame" data-frame>
          ${["nw", "ne", "sw", "se"].map((k) => `<button type="button" class="vf-crop-grip vf-crop-grip--${k}" data-grip="${k}" style="${k.includes("w") ? "left" : "right"}:-14px;${k.includes("n") ? "top" : "bottom"}:-14px" aria-label="${{ nw: "Top left", ne: "Top right", sw: "Bottom left", se: "Bottom right" }[k]} corner (the arrow keys move it)"></button>`).join("")}
        </div>
      </div>
      <p class="lq-error" data-crop-error role="alert"></p>
      <div class="vf-crop-tools">
        <button type="button" class="lq-btn lq-btn--quiet" data-crop-cancel>Cancel</button>
        <button type="button" class="lq-btn lq-btn--ghost" data-crop-all>Whole picture</button>
        <button type="button" class="lq-btn lq-btn--primary" data-crop-ok>Use this crop</button>
      </div>`;
    document.body.append(dlg);
    const stage = dlg.querySelector("[data-stage]");
    const img = stage.querySelector("img");
    const frame = dlg.querySelector("[data-frame]");
    let rect = start ? { ...start } : { x: 0.08, y: 0.08, w: 0.84, h: 0.84 };
    let done = false;

    const paint = () => {
      frame.style.left = `${rect.x * 100}%`;
      frame.style.top = `${rect.y * 100}%`;
      frame.style.width = `${rect.w * 100}%`;
      frame.style.height = `${rect.h * 100}%`;
    };
    const fromCorners = (ax, ay, bx, by) => {
      const x = clamp(Math.min(ax, bx)), y = clamp(Math.min(ay, by));
      rect = { x, y, w: clamp(Math.max(ax, bx)) - x, h: clamp(Math.max(ay, by)) - y };
      paint();
    };
    const at = (e) => {
      const b = img.getBoundingClientRect();
      return [clamp((e.clientX - b.left) / b.width), clamp((e.clientY - b.top) / b.height)];
    };
    // The corner opposite the one being pulled stays where it is.
    const anchorOf = (grip) => [grip.includes("w") ? rect.x + rect.w : rect.x, grip.includes("n") ? rect.y + rect.h : rect.y];

    let drag = null; // { ax, ay }: the fixed corner while the pointer moves the other one
    stage.addEventListener("pointerdown", (e) => {
      if (e.button > 0) return;
      const grip = e.target.closest("[data-grip]")?.dataset.grip;
      const [px, py] = at(e);
      const [ax, ay] = grip ? anchorOf(grip) : [px, py];
      drag = { ax, ay, moved: Boolean(grip), before: { ...rect } };
      try { stage.setPointerCapture(e.pointerId); } catch { /* a pointer that is already gone */ }
      e.preventDefault();
    });
    stage.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const [px, py] = at(e);
      if (!drag.moved && Math.abs(px - drag.ax) < 0.01 && Math.abs(py - drag.ay) < 0.01) return;
      drag.moved = true;
      fromCorners(drag.ax, drag.ay, px, py);
    });
    const drop = () => {
      if (!drag) return;
      // A tap, or a frame too small to mean anything: the frame from before stays.
      if (!drag.moved || rect.w < MIN || rect.h < MIN) { rect = drag.before; paint(); }
      drag = null;
    };
    stage.addEventListener("pointerup", drop);
    stage.addEventListener("pointercancel", drop);
    frame.addEventListener("keydown", (e) => {
      const grip = e.target.closest("[data-grip]")?.dataset.grip;
      const step = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key];
      if (!grip || !step) return;
      e.preventDefault();
      const [ax, ay] = anchorOf(grip);
      const mx = grip.includes("w") ? rect.x : rect.x + rect.w;
      const my = grip.includes("n") ? rect.y : rect.y + rect.h;
      const nx = clamp(mx + step[0]), ny = clamp(my + step[1]);
      if (Math.abs(nx - ax) >= MIN && Math.abs(ny - ay) >= MIN) fromCorners(ax, ay, nx, ny);
    });

    const close = (result) => {
      if (done) return;
      done = true;
      dlg.close();
      dlg.remove();
      URL.revokeObjectURL(url);
      resolve(result);
    };
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(undefined); });
    dlg.querySelector("[data-crop-cancel]").addEventListener("click", () => close(undefined));
    dlg.querySelector("[data-crop-all]").addEventListener("click", () => close({ file: null, rect: null }));
    dlg.querySelector("[data-crop-ok]").addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true; // running
      try {
        close({ file: await cropFile(file, rect), rect: { ...rect } });
      } catch {
        btn.disabled = false;
        dlg.querySelector("[data-crop-error]").textContent = "Cropping didn't work. Please try again, or have the whole picture read.";
      }
    });
    img.addEventListener("error", () => {
      dlg.querySelector("[data-crop-error]").textContent = "Your browser can't show this picture (e.g. HEIC). It will be read as a whole.";
      frame.hidden = true;
      dlg.querySelector("[data-crop-ok]").hidden = true;
    });
    paint();
    dlg.showModal();
  });
}
