// "Running AI models": which AI model jobs a listed PC can run on its own graphics card.
// The deciding number is graphics memory (VRAM). A model that fits in VRAM runs fast; one that only fits
// across VRAM and system memory still runs, but several times slower.
// Chat sizes are Ollama's 4-bit downloads (ollama.com/library, read 7 Dec 2026) plus ~1.5 GB for the chat itself.
// Image needs are the usual working minimums for SDXL and the FP8 build of FLUX.1 in ComfyUI.
// Shared by the build and the browser: no imports.

export const AI_REQS_CHECKED = '2026-12-07';
const OS_RAM_GB = 6; // memory Windows and apps keep for themselves

export const AI_REQS = Object.freeze([
  { name: 'Chat with small AI models', eg: 'Qwen3 8B, Llama 3.1 8B', size: 5.2, vram: 7, spill: true },
  { name: 'Chat with mid-size models', eg: 'Qwen3 14B, Gemma 3 12B', size: 9.3, vram: 11, spill: true },
  { name: 'Chat with large models', eg: 'Qwen3 32B, Gemma 3 27B', size: 20, vram: 22, spill: true },
  { name: 'Chat with 70B models', eg: 'Llama 3.1 70B', size: 43, vram: 46, spill: true },
  { name: 'Make images with SDXL', eg: 'Stable Diffusion XL in ComfyUI', vram: 8, spill: false, image: true },
  { name: 'Make images with FLUX', eg: 'FLUX.1 (FP8) in ComfyUI', vram: 12, spill: false, image: true },
]);

// pc: { vram: GB or null, ram: GB or 0, nvidia: boolean }
// Returns { level: 'fast' | 'slow' | 'no' | 'unknown', label, why }
export function aiCheck(pc, job) {
  if (!pc.vram) return { level: 'unknown', label: 'Not known', why: 'The listing doesn’t say how much graphics memory the card has.' };
  if (pc.vram >= job.vram) {
    const why = job.image && !pc.nvidia ? 'Fits in graphics memory. Image tools are set up mainly for NVIDIA cards, so expect some extra setup.' : 'Fits in graphics memory, so it runs at full speed.';
    return { level: 'fast', label: 'Runs fast', why };
  }
  if (job.spill && pc.ram && pc.vram + pc.ram - OS_RAM_GB >= job.size) {
    return { level: 'slow', label: 'Runs slowly', why: `Too big for ${pc.vram} GB of graphics memory, so part of it runs from system memory, several times slower.` };
  }
  return { level: 'no', label: 'Not enough memory', why: job.spill ? `Needs about ${job.size} GB across graphics and system memory.` : `Needs about ${job.vram} GB of graphics memory.` };
}

export const aiPcFromDeal = d => ({ vram: d.vr || null, ram: d.ramGb || 0, nvidia: /^(RTX|GTX)\b/.test(String(d.g || '')) });
