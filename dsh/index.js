// DeepSeek Harness (dsh) plugin, host half of dsh-exam-countdown.
//
// The whole widget is browser-side (see dsh/client.js): a countdown pill in
// the composer dock (`conversation.input.dock` slot) with its own inline
// editor, persisted in the browser's localStorage. There is deliberately
// nothing for the host to do — no routes, no tools, no fs, no network —
// which is why the capability scan on the catalog card comes back empty.
//
// This file exists so the package has a server half to mount: the
// cordis.patch.yml insert row makes the installed package a mounted plugin,
// and a mounted plugin is what carries the client bundle into the web app.
// Registering one inert object keeps the mount honest without inventing
// services the host then has to track.

export const inert = true;

export function apply(ctx) {
  // Nothing to provide, nothing to inject: the client half is the plugin.
  void ctx;
}
