// client/src/components/AppErrorBoundary.jsx
// Instead of a blank white page when a screen crashes:
//  - after a new deploy, an open (or cached) page may ask for old code files that no longer
//    exist ("Failed to fetch dynamically imported module") -> reload once automatically
//  - any other error -> a small "Something went wrong / Reload" card
import { Component } from "react";

const RELOAD_KEY = "md_chunk_reload_at";

const isStaleCodeError = (err) =>
  /dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk|preload/i.test(
    String(err?.message || err),
  );

/** Reload once (not more than once a minute, so a real outage can't loop). */
export function reloadForNewVersion() {
  const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
  if (Date.now() - last < 60 * 1000) return false;
  sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  window.location.reload();
  return true;
}

// Vite fires this when a lazy screen's file can't be loaded
if (typeof window !== "undefined") {
  window.addEventListener("vite:preloadError", (event) => {
    if (reloadForNewVersion()) event.preventDefault();
  });
}

export default class AppErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Screen crashed:", error, info?.componentStack);
    if (isStaleCodeError(error)) reloadForNewVersion();
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-bold text-[#001F3F]">Something went wrong</h1>
          <p className="mt-2 text-sm text-slate-500">
            This screen couldn't load. Reloading usually fixes it.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 w-full rounded-xl bg-[#001F3F] px-4 py-3 text-sm font-bold text-white"
          >
            Reload
          </button>
        </div>
      </div>
    );
  }
}
