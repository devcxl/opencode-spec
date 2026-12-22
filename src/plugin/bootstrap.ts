import { loadPrompt } from "./prompts.js"

/** Load the packaged bootstrap for this plugin instance. */
export async function loadBootstrap(packageRoot: string): Promise<string> {
  const content = await loadPrompt(packageRoot, "bootstrap")
  if (!content) throw new Error("OpenSpec bootstrap prompt not found")
  return content
}
