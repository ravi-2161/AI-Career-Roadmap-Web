const express = require("express");
const fs = require("fs");
const path = require("path");

for (const envName of [".env.local", ".env"]) {
  const envPath = path.join(__dirname, envName);
  if (fs.existsSync(envPath)) {
    try {
      const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        const eq = line.indexOf("=");
        if (eq <= 0) continue;
        const key = line.slice(0, eq).trim();
        let val = line.slice(eq + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (key && !(key in process.env)) {
          process.env[key] = val;
        }
      }
    } catch {
      // Ignore unreadable local env files
    }
  }
}

const apiRouter = require("./server/api-router");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";
const APP_NAME = process.env.APP_NAME || "CareerGo";
const frontendDir = path.join(__dirname, "frontend");
const publicDir = path.join(__dirname, "public");
const supabaseUmdPath = path.join(__dirname, "node_modules", "@supabase", "supabase-js", "dist", "umd", "supabase.js");

app.disable("x-powered-by");
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: APP_NAME });
});

app.get("/api/v1/health", (_req, res) => {
  res.json({ status: "ok", service: APP_NAME });
});

app.get("/vendor/supabase.js", (_req, res) => {
  if (!fs.existsSync(supabaseUmdPath)) {
    return res.status(404).type("text/plain").send("Supabase client bundle not found.");
  }
  res.setHeader("Cache-Control", "public, max-age=86400");
  return res.type("application/javascript").sendFile(supabaseUmdPath);
});

app.use("/api/v1", apiRouter);

app.use("/api", (_req, res) => {
  res.status(404).json({
    detail: "API endpoint not found."
  });
});

const staticOptions = {
  setHeaders(res, filePath) {
    if (/\.(html|js|css)$/i.test(filePath)) {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    }
  }
};

app.use(express.static(publicDir, staticOptions));
app.use(express.static(frontendDir, staticOptions));

app.get("/privacy", (_req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.sendFile(path.join(frontendDir, "privacy.html"));
});

app.get("/terms", (_req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.sendFile(path.join(frontendDir, "terms.html"));
});

app.use((req, res, next) => {
  if (req.method !== "GET" || path.extname(req.path)) {
    return next();
  }
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  return res.sendFile(path.join(frontendDir, "index.html"));
});

const { getSupabaseConfigDiagnostics } = require("./server/supabase-client");

app.listen(PORT, HOST, () => {
  const diag = getSupabaseConfigDiagnostics();
  console.log(`${APP_NAME} server running at http://${HOST}:${PORT}`);
  console.log(
    `Supabase config check: url=${diag.env.supabaseUrlPresent && diag.env.supabaseUrlValid}, anonKey=${diag.env.supabaseAnonKeyPresent}, serviceRoleKey=${diag.env.supabaseServiceRoleKeyPresent}`
  );
  if (diag.diagnostics.length) {
    console.warn("Supabase configuration notices:", diag.diagnostics.join(" | "));
  }
});
