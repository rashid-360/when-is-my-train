import express from 'express';
import cors from 'cors';
import { router } from './routes/api.js';

const app = express();
app.use(cors());
app.use('/api', router);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`when-is-my-train backend listening on http://localhost:${PORT}`);
});
