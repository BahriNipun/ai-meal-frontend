const { createProxyMiddleware } = require("http-proxy-middleware");

// Keep the /api prefix intact. Only the local dev server reads MEAL_API_PORT.
module.exports = function setupProxy(app) {
  const port = process.env.MEAL_API_PORT || "7072";
  if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
    throw new Error("MEAL_API_PORT must be a port number between 1 and 65535.");
  }
  app.use(createProxyMiddleware(path => path === "/api" || path.startsWith("/api/"), {
    target: `http://127.0.0.1:${port}`,
    changeOrigin: true,
  }));
};
