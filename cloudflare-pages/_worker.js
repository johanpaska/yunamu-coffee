export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (
      url.pathname.startsWith("/_next/static/") ||
      url.pathname.startsWith("/images/") ||
      url.pathname === "/favicon.ico"
    ) {
      return env.ASSETS.fetch(request);
    }
    return env.WORKER.fetch(request);
  },
};
