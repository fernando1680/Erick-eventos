const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 8080;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const events = [
  {
    id: "casamento-juliana-marcos",
    title: "Casamento Juliana & Marcos",
    category: "CASAMENTO",
    date: "20 DE DEZEMBRO, 2026",
    location: "São Luís • MA",
    description: "Um dia inesquecível, registrado em cada detalhe.",
    cover: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=85",
    photos: 128,
    price: 5
  },
  {
    id: "formatura-2026",
    title: "Formatura 2026",
    category: "FORMATURA",
    date: "18 DE DEZEMBRO, 2026",
    location: "São Luís • MA",
    description: "Conquistas que merecem ser lembradas para sempre.",
    cover: "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1200&q=85",
    photos: 96,
    price: 5
  },
  {
    id: "aniversario-sofia",
    title: "15 anos da Sofia",
    category: "ANIVERSÁRIO",
    date: "12 DE DEZEMBRO, 2026",
    location: "São Luís • MA",
    description: "Uma noite de alegria, família e celebração.",
    cover: "https://images.unsplash.com/photo-1530103862676-de8c9deople?auto=format&fit=crop&w=1200&q=85",
    photos: 74,
    price: 5
  }
];

app.get("/api/health", (_req, res) => res.json({ status: "ok", app: "Erick Eventos" }));
app.get("/api/events", (_req, res) => res.json(events));
app.get("/api/events/:id", (req, res) => {
  const event = events.find(item => item.id === req.params.id);
  if (!event) return res.status(404).json({ error: "Evento não encontrado" });
  res.json(event);
});

app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Erick Eventos rodando na porta ${PORT}`);
});