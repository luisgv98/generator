import express from 'express';
import cors from 'cors';
import JSZip from 'jszip';
import { crudSpecSchema } from './schema.js';
import { generateCrudFiles } from './templates.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, name: 'crud-generator-backend' });
});

app.post('/api/generator/crud', async (req, res) => {
  const parsed = crudSpecSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: 'Spec inválida',
      errors: parsed.error.flatten()
    });
  }

  const spec = parsed.data;
  const files = generateCrudFiles(spec);
  const zip = new JSZip();

  files.forEach(file => zip.file(file.path, file.content));

  const buffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 }
  });

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${toKebab(spec.featureName)}.zip"`);
  res.send(buffer);
});

const port = process.env.PORT || 3001;
app.listen(port, () => {
  console.log(`CRUD generator backend escuchando en http://localhost:${port}`);
});

function toKebab(value) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .toLowerCase();
}
