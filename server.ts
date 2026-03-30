import express from "express";
import path from "path";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Mock Database
  let inventory = [
    { id: "1", name: "NVIDIA RTX 4090", quantity: 5, location: "Rack 1", status: "ATIVO", category: "GPU" },
    { id: "2", name: "AMD Ryzen 9 7950X", quantity: 2, location: "Shelf A", status: "CRITICO", category: "CPU" },
    { id: "3", name: "Samsung 980 Pro 2TB", quantity: 15, location: "Drawer 4", status: "ATIVO", category: "SSD" },
    { id: "4", name: "Corsair Vengeance 32GB", quantity: 0, location: "Shelf B", status: "EXPIRADO", category: "RAM" },
    { id: "5", name: "ASUS ROG Strix Z790", quantity: 3, location: "Rack 2", status: "ALERTA", category: "Motherboard" },
  ];

  // API Routes
  app.get("/api/inventory", (req, res) => {
    res.json(inventory);
  });

  app.post("/api/inventory", (req, res) => {
    const newItem = { ...req.body, id: Date.now().toString() };
    inventory.push(newItem);
    res.status(201).json(newItem);
  });

  app.put("/api/inventory/:id", (req, res) => {
    const { id } = req.params;
    inventory = inventory.map(item => item.id === id ? { ...item, ...req.body } : item);
    res.json({ success: true });
  });

  app.delete("/api/inventory/:id", (req, res) => {
    const { id } = req.params;
    inventory = inventory.filter(item => item.id !== id);
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
