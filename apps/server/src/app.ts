import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/auth.routes";
import chatRoutes from "./routes/chat.routes";
import userRoutes from "./routes/users.routes";
import publicationsRoutes from "./routes/publications.routes";
import publicApiV1Routes from "./routes/public_api.routes";
import reportsRoutes from "./routes/reports.routes";
import savedSearchesRoutes from "./routes/saved_searches.routes";
import favoritesRoutes from "./routes/favorites.routes";
import seoRoutes from "./routes/seo.routes";
import webhooksRoutes from "./routes/webhooks.routes";
import leadsRoutes from "./routes/leads.routes";
import moderationRoutes from "./routes/moderation.routes";
import incidentsRoutes from "./routes/incidents.routes";
import notificationsRoutes from "./routes/notifications.routes";
import apikeysRoutes from "./routes/apikeys.routes";
import path from "path";

const app = express();
app.use(express.json());

// CORS para app interna (Vite) excepto la API pública
app.use((req, res, next) => {
  if (req.path.startsWith('/api/v1')) return next();
  return (cors({ origin: "http://localhost:5173", credentials: true }) as any)(req, res, next);
});
app.use(cookieParser());

app.use((req, res, next) => {
  res.header("Access-Control-Allow-Credentials", "true");
  // Para /api/v1 manejamos CORS selectivo abajo
  if (!req.path.startsWith('/api/v1')) {
    res.header("Access-Control-Allow-Origin", "http://localhost:5173");
  }
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization, X-API-Key, X-API-Version, Idempotency-Key");
  next();
});


app.use("/api/users", userRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/publications", publicationsRoutes);
let publicOrigins = (process.env.PUBLIC_API_CORS_ORIGINS || "").split(',').map(s=>s.trim()).filter(Boolean);
// Dev fallback: permitir embed local y vite si no hay config
if (!publicOrigins.length) publicOrigins = ["http://localhost:4100","http://localhost:5173"];
app.use("/api/v1", cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, false as any);
    const ok = publicOrigins.some(o => o === origin);
    cb(null, ok);
  },
  credentials: false
}));
app.use("/api/v1", publicApiV1Routes);
app.use("/api/reports", reportsRoutes);
app.use("/api/searches", savedSearchesRoutes);
app.use("/api/favorites", favoritesRoutes);
app.use("/api/webhooks", webhooksRoutes);
app.use("/api/leads", leadsRoutes);
app.use("/api/moderation", moderationRoutes);
app.use("/api/incidents", incidentsRoutes);
app.use("/api/notifications", notificationsRoutes);
app.use("/api/apikeys", apikeysRoutes);
app.use("/", seoRoutes);
// Serve cached feeds
app.use("/feeds-cache", express.static(path.resolve(process.cwd(), "data/feeds")));
// Static for uploaded media
app.use("/uploads", express.static(path.resolve(process.cwd(), "data/uploads")));

export default app;
