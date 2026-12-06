const express = require("express");
const path = require("path");
const apiRouter = require("./server/api-router");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";
const APP_NAME = process.env.APP_NAME || "CareerOS — Career Roadmap";
const frontendDir = path.join(__dirname, "frontend");

app.disable("x-powered-by");
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: APP_NAME });
});

app.get("/api/v1/health", (_req, res) => {
  res.json({ status: "ok", service: APP_NAME });
});

app.use("/api/v1", apiRouter);

app.use("/api", (_req, res) => {
  res.status(404).json({
    detail: "API endpoint not found."
  });
});

app.use(express.static(frontendDir));

app.use((req, res, next) => {
  if (req.method !== "GET" || path.extname(req.path)) {
    return next();
  }
  return res.sendFile(path.join(frontendDir, "index.html"));
});

app.listen(PORT, HOST, () => {
  console.log(`${APP_NAME} server running at http://${HOST}:${PORT}`);
});
